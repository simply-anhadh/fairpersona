import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle, XCircle, Award, RefreshCw, Home } from 'lucide-react';
import { useStore } from '../store/useStore';
import { TestCompletion } from '../types';
import clsx from 'clsx';

interface TestResultsPageProps {
  testResult: TestCompletion;
  onRetake: () => void;
  onHome: () => void;
}

export function TestResultsPage({ testResult, onRetake, onHome }: TestResultsPageProps) {
  const { darkMode, userCertifications, setUserCertifications } = useStore();
  const [isMinting, setIsMinting] = useState(false);
  const [isMinted, setIsMinted] = useState(false);

  const { test, result, skill, credentialId } = testResult;
  const verifyUrl = credentialId ? `${window.location.origin}/#verify/${credentialId}` : null;

  // The server already saved a verified stamp to the profile; mirror it locally once.
  useEffect(() => {
    if (!credentialId) return;
    const { userCertifications: current, setUserCertifications: save } = useStore.getState();
    if (current.some((c) => c.id === credentialId)) return;
    save([...current, {
      id: credentialId,
      userId: test.userId,
      skillId: skill.id,
      skillName: skill.name,
      testId: test.id,
      score: result.score,
      certifiedAt: new Date().toISOString(),
      verified: true,
    }]);
  }, [credentialId, test.userId, test.id, skill.id, skill.name, result.score]);
  const { score, passed, feedback, pendingReview } = result;

  const handleMintBadge = async () => {
    if (!passed) return;

    setIsMinting(true);

    try {
      // Saved on this device only. It stays a self-check (verified: false)
      // until grading runs on a server and issues the stamp.
      const certification = {
        id: `cert_${Date.now()}`,
        userId: test.userId,
        skillId: skill.id,
        skillName: skill.name,
        testId: test.id,
        score,
        certifiedAt: new Date().toISOString(),
        verified: false
      };

      setUserCertifications([...userCertifications, certification]);
      setIsMinted(true);
    } catch (error) {
      console.error('Error minting badge:', error);
    } finally {
      setIsMinting(false);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-green-500';
    if (score >= 80) return 'text-blue-500';
    if (score >= 70) return 'text-yellow-500';
    return 'text-red-500';
  };

  return (
    <div className={clsx(
      'min-h-screen py-8',
      darkMode ? 'bg-gray-900' : 'bg-gray-50'
    )}>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <div className={clsx(
            'w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6',
            passed ? 'bg-green-500' : 'bg-red-500'
          )}>
            {passed ? (
              <CheckCircle size={48} className="text-white" />
            ) : (
              <XCircle size={48} className="text-white" />
            )}
          </div>

          <h1 className={clsx(
            'text-4xl font-bold mb-4',
            darkMode ? 'text-white' : 'text-gray-900'
          )}>
            {passed ? 'Congratulations!' : 'Test Not Passed'}
          </h1>

          <p className={clsx(
            'text-xl',
            darkMode ? 'text-gray-400' : 'text-gray-600'
          )}>
            {passed 
              ? `You've successfully passed the ${skill.name} certification test!`
              : `You scored ${score}% but need ${skill.passThreshold}% to pass.`
            }
          </p>
        </motion.div>

        {/* Score Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className={clsx(
            'p-8 rounded-2xl border mb-8',
            darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'
          )}
        >
          <div className="text-center mb-6">
            <div className="flex items-center justify-center space-x-4 mb-4">
              <div className="text-4xl">{skill.icon}</div>
              <div>
                <h2 className={clsx(
                  'text-2xl font-bold',
                  darkMode ? 'text-white' : 'text-gray-900'
                )}>
                  {skill.name}
                </h2>
                <p className={clsx(
                  'text-sm',
                  darkMode ? 'text-gray-400' : 'text-gray-600'
                )}>
                  Certification Test Results
                </p>
              </div>
            </div>

            {/* Score Display */}
            <div className="relative w-32 h-32 mx-auto mb-6">
              <svg className="w-32 h-32 transform -rotate-90" viewBox="0 0 120 120">
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  stroke={darkMode ? '#374151' : '#E5E7EB'}
                  strokeWidth="8"
                  fill="none"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="50"
                  stroke="url(#scoreGradient)"
                  strokeWidth="8"
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={`${(score / 100) * 314} 314`}
                  className="transition-all duration-1000 ease-out"
                />
                <defs>
                  <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" className={`stop-color-${passed ? 'green' : 'red'}-500`} />
                    <stop offset="100%" className={`stop-color-${passed ? 'green' : 'red'}-600`} />
                  </linearGradient>
                </defs>
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="text-center">
                  <div className={clsx(
                    'text-3xl font-bold',
                    getScoreColor(score)
                  )}>
                    {score}%
                  </div>
                  <div className={clsx(
                    'text-xs',
                    darkMode ? 'text-gray-400' : 'text-gray-600'
                  )}>
                    Score
                  </div>
                </div>
              </div>
            </div>

            {/* Test Stats */}
            <div className="grid md:grid-cols-3 gap-6">
              <div className="text-center">
                <div className={clsx(
                  'text-2xl font-bold mb-1',
                  darkMode ? 'text-white' : 'text-gray-900'
                )}>
                  {test.questions.length}
                </div>
                <div className={clsx(
                  'text-sm',
                  darkMode ? 'text-gray-400' : 'text-gray-600'
                )}>
                  Questions
                </div>
              </div>
              <div className="text-center">
                <div className={clsx(
                  'text-2xl font-bold mb-1',
                  darkMode ? 'text-white' : 'text-gray-900'
                )}>
                  {Math.floor(test.timeSpent / 60)}m
                </div>
                <div className={clsx(
                  'text-sm',
                  darkMode ? 'text-gray-400' : 'text-gray-600'
                )}>
                  Time Taken
                </div>
              </div>
              <div className="text-center">
                <div className={clsx(
                  'text-2xl font-bold mb-1',
                  passed ? 'text-green-500' : 'text-red-500'
                )}>
                  {passed ? 'PASS' : 'FAIL'}
                </div>
                <div className={clsx(
                  'text-sm',
                  darkMode ? 'text-gray-400' : 'text-gray-600'
                )}>
                  Result
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Feedback */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className={clsx(
            'p-6 rounded-xl border mb-8',
            darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'
          )}
        >
          <h3 className={clsx(
            'text-xl font-semibold mb-4',
            darkMode ? 'text-white' : 'text-gray-900'
          )}>
            Detailed Feedback
          </h3>
          {pendingReview > 0 && (
            <p className={clsx('mb-4 text-sm', darkMode ? 'text-gray-400' : 'text-gray-600')}>
              {pendingReview === 1 ? 'Your written answer is' : `${pendingReview} written answers are`} saved but not scored yet. Your score comes from the multiple choice questions.
            </p>
          )}
          <div className="space-y-2">
            {feedback.map((item, index) => (
              <div
                key={index}
                className={clsx(
                  'p-3 rounded-lg text-sm',
                  darkMode ? 'bg-gray-700' : 'bg-gray-50'
                )}
              >
                <span className={darkMode ? 'text-gray-300' : 'text-gray-700'}>
                  {item}
                </span>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="flex flex-col sm:flex-row gap-4 justify-center"
        >
          {passed ? (
            <>
              {verifyUrl ? (
                <a
                  href={verifyUrl}
                  className="flex items-center justify-center space-x-2 px-8 py-4 bg-green-500 text-white rounded-xl font-semibold text-lg"
                >
                  <CheckCircle size={20} />
                  <span>Verified stamp issued: open its public page</span>
                </a>
              ) : !isMinted ? (
                <button
                  onClick={handleMintBadge}
                  disabled={isMinting}
                  className="flex items-center justify-center space-x-2 px-8 py-4 bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700 disabled:opacity-50 text-white rounded-xl font-semibold text-lg transition-all duration-200"
                >
                  {isMinting ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Award size={20} />
                      <span>Save to my passport</span>
                    </>
                  )}
                </button>
              ) : (
                <div className="flex items-center space-x-2 px-8 py-4 bg-green-500 text-white rounded-xl font-semibold text-lg">
                  <CheckCircle size={20} />
                  <span>Saved to your passport</span>
                </div>
              )}

              <button
                onClick={onHome}
                className={clsx(
                  'flex items-center justify-center space-x-2 px-8 py-4 rounded-xl font-semibold text-lg transition-colors duration-200',
                  darkMode
                    ? 'bg-gray-700 hover:bg-gray-600 text-white'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-900'
                )}
              >
                <Home size={20} />
                <span>Back to Dashboard</span>
              </button>
            </>
          ) : (
            <>
              <button
                onClick={onRetake}
                className="flex items-center justify-center space-x-2 px-8 py-4 bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white rounded-xl font-semibold text-lg transition-all duration-200"
              >
                <RefreshCw size={20} />
                <span>Retake test</span>
              </button>

              <button
                onClick={onHome}
                className={clsx(
                  'flex items-center justify-center space-x-2 px-8 py-4 rounded-xl font-semibold text-lg transition-colors duration-200',
                  darkMode
                    ? 'bg-gray-700 hover:bg-gray-600 text-white'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-900'
                )}
              >
                <Home size={20} />
                <span>Back to Dashboard</span>
              </button>
            </>
          )}
        </motion.div>

        {/* Certificate Preview (if passed and minted) */}
        {passed && isMinted && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
            className={clsx(
              'mt-8 p-8 rounded-2xl border-2 border-dashed',
              darkMode ? 'border-gray-600 bg-gray-800/50' : 'border-gray-300 bg-gray-50/50'
            )}
          >
            <div className="text-center">
              <h3 className={clsx(
                'text-2xl font-bold mb-4',
                darkMode ? 'text-white' : 'text-gray-900'
              )}>
                Saved as a self-check
              </h3>
              <p className={clsx(
                'text-sm mb-4',
                darkMode ? 'text-gray-400' : 'text-gray-600'
              )}>
                This result is saved on this device and shows on your passport as a self-check. It becomes a verified stamp once grading runs on our server.
              </p>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}