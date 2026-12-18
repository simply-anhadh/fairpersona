import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Clock,  CheckCircle,  Camera,  Upload, Code } from 'lucide-react';
import { useStore } from '../store/useStore';
import { availableSkills } from '../utils/skillsData';
import { GradingError, startServerTest, submitServerTest } from '../services/gradingService';
import { TestQuestion, SkillTest, TestAnswer, TestCompletion } from '../types';
import Webcam from 'react-webcam';
import clsx from 'clsx';
import toast from 'react-hot-toast';

// 'server' grades on the grading server in server/ and keeps the answer key
// out of the browser bundle. Anything else grades in the browser as a self-check.
// Keep the local branches below unreachable in server mode, so the build
// drops the question bank chunk.
const SERVER_GRADING = import.meta.env.VITE_GRADING_MODE === 'server';

interface TestInterfaceProps {
  skillId: string;
  onComplete: (result: TestCompletion) => void;
  onExit: () => void;
}

export function TestInterface({ skillId, onComplete, onExit }: TestInterfaceProps) {
  const { darkMode, user, setActiveTest } = useStore();
  const [currentTest, setCurrentTest] = useState<SkillTest | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answers, setAnswers] = useState<TestAnswer[]>([]);
  const [timeRemaining, setTimeRemaining] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [proctoringEnabled, setProctoringEnabled] = useState(false);
  const webcamRef = useRef<Webcam>(null);
  const timerRef = useRef<NodeJS.Timeout>();
  const submitRef = useRef<() => void>(() => {});

  const skill = availableSkills.find(s => s.id === skillId);

  const [loadError, setLoadError] = useState<string | null>(null);
  const [slowStart, setSlowStart] = useState(false);
  const attemptIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!skill || !user) return;
    let cancelled = false;
    // A sleeping free server can take up to a minute to answer.
    const slowTimer = setTimeout(() => setSlowStart(true), 4000);

    const begin = async () => {
      let questions: TestQuestion[];
      let seconds = skill.estimatedTime * 60;
      if (SERVER_GRADING) {
        const started = await startServerTest(skill.id);
        attemptIdRef.current = started.attemptId;
        questions = started.questions;
        seconds = started.timeLimitSeconds;
      } else {
        const { generateSkillTest } = await import('../utils/testGenerator');
        questions = generateSkillTest(skill);
      }
      clearTimeout(slowTimer);
      if (cancelled) return;

      const test: SkillTest = {
        id: attemptIdRef.current ?? `test_${Date.now()}`,
        skillId: skill.id,
        userId: user.id,
        questions,
        startedAt: new Date().toISOString(),
        status: 'in_progress',
        timeSpent: 0,
        answers: []
      };

      setCurrentTest(test);
      setActiveTest(test);
      setTimeRemaining(seconds);
      setAnswers(new Array(questions.length).fill(null));

      timerRef.current = setInterval(() => {
        setTimeRemaining(prev => {
          if (prev <= 1) {
            // Use the latest submit handler; the one captured here would see no test yet
            submitRef.current();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    };

    begin().catch((error) => {
      console.error('Error starting test:', error);
      clearTimeout(slowTimer);
      if (cancelled) return;
      setLoadError(
        error instanceof GradingError && error.status < 500
          ? error.message
          : "The test couldn't start. Check your connection and try again.",
      );
    });

    return () => {
      cancelled = true;
      clearTimeout(slowTimer);
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [skill, user, setActiveTest]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleAnswerChange = (answer: TestAnswer['answer']) => {
    const newAnswers = [...answers];
    newAnswers[currentQuestionIndex] = {
      questionId: currentTest!.questions[currentQuestionIndex].id,
      answer,
      timeSpent: 0,
    };
    setAnswers(newAnswers);
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex < currentTest!.questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    }
  };

  const handlePreviousQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    }
  };

  const handleSubmitTest = async () => {
    if (!currentTest || !skill || isSubmitting) return;

    setIsSubmitting(true);

    try {
      const given = answers.map(a => a?.answer);
      let result: TestCompletion['result'];
      let credentialId: string | null = null;
      if (SERVER_GRADING) {
        if (!attemptIdRef.current) throw new Error('No test attempt to submit');
        const graded = await submitServerTest(attemptIdRef.current, given);
        credentialId = graded.credentialId;
        result = graded;
      } else {
        const { gradeTest } = await import('../utils/testGenerator');
        result = gradeTest(currentTest.questions, given, skill.passThreshold);
      }
      
      // Update test status
      const completedTest: SkillTest = {
        ...currentTest,
        completedAt: new Date().toISOString(),
        status: result.passed ? 'completed' : 'failed',
        score: result.score,
        passed: result.passed,
        answers
      };

      if (timerRef.current) clearInterval(timerRef.current);
      onComplete({
        test: completedTest,
        result,
        skill,
        credentialId
      });
    } catch (error) {
      console.error('Error submitting test:', error);
      toast.error(
        error instanceof GradingError && error.status < 500 && error.status !== 401
          ? error.message
          : "Your answers couldn't be sent. Check your connection and submit again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };
  submitRef.current = handleSubmitTest;

  const renderQuestion = (question: TestQuestion) => {
    const currentAnswer = answers[currentQuestionIndex]?.answer;

    switch (question.type) {
      case 'mcq':
        return (
          <div className="space-y-4">
            <h3 className={clsx(
              'text-lg font-semibold mb-4',
              darkMode ? 'text-white' : 'text-gray-900'
            )}>
              {question.question}
            </h3>
            <div className="space-y-3">
              {question.options?.map((option, index) => (
                <label
                  key={index}
                  className={clsx(
                    'flex items-center p-4 rounded-lg border cursor-pointer transition-all duration-200',
                    currentAnswer === index
                      ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/20'
                      : darkMode
                      ? 'border-gray-600 hover:border-gray-500 bg-gray-700'
                      : 'border-gray-200 hover:border-gray-300 bg-white'
                  )}
                >
                  <input
                    type="radio"
                    name={`question-${question.id}`}
                    value={index}
                    checked={currentAnswer === index}
                    onChange={() => handleAnswerChange(index)}
                    className="mr-3 text-indigo-600"
                  />
                  <span className={darkMode ? 'text-white' : 'text-gray-900'}>
                    {option}
                  </span>
                </label>
              ))}
            </div>
          </div>
        );

      case 'short_text':
      case 'scenario':
        return (
          <div className="space-y-4">
            <h3 className={clsx(
              'text-lg font-semibold mb-4',
              darkMode ? 'text-white' : 'text-gray-900'
            )}>
              {question.question}
            </h3>
            <textarea
              value={typeof currentAnswer === 'string' ? currentAnswer : ''}
              onChange={(e) => handleAnswerChange(e.target.value)}
              placeholder="Type your answer here..."
              rows={6}
              className={clsx(
                'w-full px-4 py-3 rounded-lg border transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500',
                darkMode
                  ? 'bg-gray-700 border-gray-600 text-white placeholder-gray-400'
                  : 'bg-white border-gray-200 text-gray-900 placeholder-gray-500'
              )}
            />
          </div>
        );

      case 'code':
        return (
          <div className="space-y-4">
            <h3 className={clsx(
              'text-lg font-semibold mb-4',
              darkMode ? 'text-white' : 'text-gray-900'
            )}>
              {question.question}
            </h3>
            <div className="relative">
              <Code size={20} className={clsx(
                'absolute top-3 left-3',
                darkMode ? 'text-gray-400' : 'text-gray-500'
              )} />
              <textarea
                value={typeof currentAnswer === 'string' ? currentAnswer : ''}
                onChange={(e) => handleAnswerChange(e.target.value)}
                placeholder="Write your code here..."
                rows={10}
                className={clsx(
                  'w-full pl-10 pr-4 py-3 rounded-lg border font-mono text-sm transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500',
                  darkMode
                    ? 'bg-gray-800 border-gray-600 text-white placeholder-gray-400'
                    : 'bg-gray-50 border-gray-200 text-gray-900 placeholder-gray-500'
                )}
              />
            </div>
          </div>
        );

      case 'file_upload':
        return (
          <div className="space-y-4">
            <h3 className={clsx(
              'text-lg font-semibold mb-4',
              darkMode ? 'text-white' : 'text-gray-900'
            )}>
              {question.question}
            </h3>
            <div className={clsx(
              'border-2 border-dashed rounded-lg p-8 text-center',
              darkMode ? 'border-gray-600' : 'border-gray-300'
            )}>
              <Upload size={48} className={clsx(
                'mx-auto mb-4',
                darkMode ? 'text-gray-400' : 'text-gray-500'
              )} />
              <p className={clsx(
                'text-lg font-medium mb-2',
                darkMode ? 'text-gray-300' : 'text-gray-700'
              )}>
                Upload your file
              </p>
              <p className={clsx(
                'text-sm mb-4',
                darkMode ? 'text-gray-500' : 'text-gray-500'
              )}>
                Drag and drop or click to browse
              </p>
              <input
                type="file"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleAnswerChange(file);
                }}
                className="hidden"
                id={`file-${question.id}`}
              />
              <label
                htmlFor={`file-${question.id}`}
                className="inline-block px-6 py-2 bg-indigo-500 hover:bg-indigo-600 text-white rounded-lg cursor-pointer transition-colors duration-200"
              >
                Choose File
              </label>
              {currentAnswer && (
                <p className={clsx(
                  'mt-2 text-sm',
                  darkMode ? 'text-gray-400' : 'text-gray-600'
                )}>
                  Selected: {(currentAnswer as File).name}
                </p>
              )}
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  if (loadError) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-lg text-ink">{loadError}</p>
        <button
          onClick={onExit}
          className="rounded-full border-[1.5px] border-ink bg-signal px-5 py-2.5 font-semibold shadow-hard-sm"
        >
          Back to tests
        </button>
      </div>
    );
  }

  if (!currentTest || !skill) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
        <div className="h-16 w-16 animate-spin rounded-full border-[3px] border-line border-t-signal" />
        {slowStart && (
          <p className="max-w-sm text-ink-muted">
            Starting the grading server. The first test after a quiet spell can take up to a minute.
          </p>
        )}
      </div>
    );
  }

  const currentQuestion = currentTest.questions[currentQuestionIndex];
  const progress = ((currentQuestionIndex + 1) / currentTest.questions.length) * 100;

  return (
    <div className={clsx(
      'min-h-screen',
      darkMode ? 'bg-gray-900' : 'bg-gray-50'
    )}>
      {/* Header */}
      <div className={clsx(
        'sticky top-0 z-40 border-b',
        darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'
      )}>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="text-2xl">{skill.icon}</div>
              <div>
                <h1 className={clsx(
                  'text-xl font-bold',
                  darkMode ? 'text-white' : 'text-gray-900'
                )}>
                  {skill.name} Certification Test
                </h1>
                <p className={clsx(
                  'text-sm',
                  darkMode ? 'text-gray-400' : 'text-gray-600'
                )}>
                  Question {currentQuestionIndex + 1} of {currentTest.questions.length}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              {/* Timer */}
              <div className={clsx(
                'flex items-center space-x-2 px-3 py-2 rounded-lg',
                timeRemaining < 300 ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300' : 
                darkMode ? 'bg-gray-700 text-gray-300' : 'bg-gray-100 text-gray-700'
              )}>
                <Clock size={16} />
                <span className="font-mono font-medium">
                  {formatTime(timeRemaining)}
                </span>
              </div>

              {/* Proctoring Toggle */}
              <button
                onClick={() => setProctoringEnabled(!proctoringEnabled)}
                className={clsx(
                  'p-2 rounded-lg transition-colors duration-200',
                  proctoringEnabled
                    ? 'bg-green-500 text-white'
                    : darkMode
                    ? 'bg-gray-700 text-gray-400 hover:bg-gray-600'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                )}
                title="Toggle webcam proctoring"
              >
                <Camera size={16} />
              </button>

              {/* Exit Button */}
              <button
                onClick={onExit}
                className={clsx(
                  'px-4 py-2 rounded-lg font-medium transition-colors duration-200',
                  darkMode
                    ? 'bg-gray-700 hover:bg-gray-600 text-white'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-900'
                )}
              >
                Exit Test
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-4">
            <div className={clsx(
              'w-full rounded-full h-2',
              darkMode ? 'bg-gray-700' : 'bg-gray-200'
            )}>
              <div
                className="bg-gradient-to-r from-indigo-500 to-purple-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid lg:grid-cols-4 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-3">
            <motion.div
              key={currentQuestionIndex}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className={clsx(
                'p-8 rounded-xl border',
                darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'
              )}
            >
              {/* Question Header */}
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center space-x-3">
                  <div className={clsx(
                    'w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold',
                    darkMode ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-800'
                  )}>
                    {currentQuestionIndex + 1}
                  </div>
                  <span className={clsx(
                    'px-2 py-1 text-xs font-medium rounded-full capitalize',
                    currentQuestion.difficulty === 'easy' ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300' :
                    currentQuestion.difficulty === 'medium' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300' :
                    'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'
                  )}>
                    {currentQuestion.difficulty}
                  </span>
                </div>
                <div className={clsx(
                  'text-sm font-medium',
                  darkMode ? 'text-gray-400' : 'text-gray-600'
                )}>
                  {currentQuestion.type === 'mcq' ? `${currentQuestion.points} points` : 'Practice · not scored yet'}
                </div>
              </div>

              {/* Question Content */}
              {renderQuestion(currentQuestion)}

              {/* Navigation */}
              <div className="flex justify-between mt-8">
                <button
                  onClick={handlePreviousQuestion}
                  disabled={currentQuestionIndex === 0}
                  className={clsx(
                    'px-6 py-3 rounded-lg font-medium transition-colors duration-200',
                    currentQuestionIndex === 0
                      ? 'opacity-50 cursor-not-allowed'
                      : darkMode
                      ? 'bg-gray-700 hover:bg-gray-600 text-white'
                      : 'bg-gray-100 hover:bg-gray-200 text-gray-900'
                  )}
                >
                  Previous
                </button>

                {currentQuestionIndex === currentTest.questions.length - 1 ? (
                  <button
                    onClick={handleSubmitTest}
                    disabled={isSubmitting}
                    className="flex items-center space-x-2 px-6 py-3 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 disabled:opacity-50 text-white rounded-lg font-medium transition-all duration-200"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle size={16} />
                        <span>Submit Test</span>
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    onClick={handleNextQuestion}
                    className="px-6 py-3 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white rounded-lg font-medium transition-all duration-200"
                  >
                    Next
                  </button>
                )}
              </div>
            </motion.div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Question Navigator */}
            <div className={clsx(
              'p-4 rounded-xl border',
              darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'
            )}>
              <h3 className={clsx(
                'font-semibold mb-3',
                darkMode ? 'text-white' : 'text-gray-900'
              )}>
                Questions
              </h3>
              <div className="grid grid-cols-5 gap-2">
                {currentTest.questions.map((_, index) => {
                  const isAnswered = answers[index]?.answer !== undefined && answers[index]?.answer !== null;
                  const isCurrent = index === currentQuestionIndex;
                  
                  return (
                    <button
                      key={index}
                      onClick={() => setCurrentQuestionIndex(index)}
                      className={clsx(
                        'w-8 h-8 rounded text-xs font-medium transition-all duration-200',
                        isCurrent
                          ? 'bg-indigo-500 text-white'
                          : isAnswered
                          ? 'bg-green-500 text-white'
                          : darkMode
                          ? 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      )}
                    >
                      {index + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Test Info */}
            <div className={clsx(
              'p-4 rounded-xl border',
              darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'
            )}>
              <h3 className={clsx(
                'font-semibold mb-3',
                darkMode ? 'text-white' : 'text-gray-900'
              )}>
                Test Information
              </h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className={darkMode ? 'text-gray-400' : 'text-gray-600'}>
                    Total Questions:
                  </span>
                  <span className={darkMode ? 'text-white' : 'text-gray-900'}>
                    {currentTest.questions.length}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className={darkMode ? 'text-gray-400' : 'text-gray-600'}>
                    Answered:
                  </span>
                  <span className={darkMode ? 'text-white' : 'text-gray-900'}>
                    {answers.filter(a => a?.answer !== undefined && a?.answer !== null).length}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className={darkMode ? 'text-gray-400' : 'text-gray-600'}>
                    Pass Threshold:
                  </span>
                  <span className={darkMode ? 'text-white' : 'text-gray-900'}>
                    {skill.passThreshold}%
                  </span>
                </div>
              </div>
            </div>

            {/* Proctoring */}
            {proctoringEnabled && (
              <div className={clsx(
                'p-4 rounded-xl border',
                darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'
              )}>
                <h3 className={clsx(
                  'font-semibold mb-3 flex items-center',
                  darkMode ? 'text-white' : 'text-gray-900'
                )}>
                  <Camera size={16} className="mr-2" />
                  Proctoring
                </h3>
                <div className="relative">
                  <Webcam
                    ref={webcamRef}
                    audio={false}
                    className="w-full rounded-lg"
                    screenshotFormat="image/jpeg"
                  />
                  <div className="absolute top-2 right-2 w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
                </div>
                <p className={clsx(
                  'text-xs mt-2',
                  darkMode ? 'text-gray-400' : 'text-gray-600'
                )}>
                  Test session is being monitored for integrity
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}