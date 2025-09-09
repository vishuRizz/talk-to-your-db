'use client';

import { useState, useEffect } from 'react';
import { Wifi, Shield, Database, CheckCircle, Clock, Zap, Globe, Lock } from 'lucide-react';

interface TechnicalLoadingProps {
  isVisible: boolean;
  databaseType: 'postgresql' | 'mongodb';
  onComplete?: () => void;
}

interface LoadingStep {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  duration: number;
  status: 'pending' | 'active' | 'completed' | 'failed';
}

export default function TechnicalLoading({ isVisible, databaseType, onComplete }: TechnicalLoadingProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [steps, setSteps] = useState<LoadingStep[]>([]);

  useEffect(() => {
    if (!isVisible) {
      setCurrentStep(0);
      setSteps([]);
      return;
    }

    const baseSteps: LoadingStep[] = [
      {
        id: 'init',
        title: 'Initializing Connection',
        description: 'Setting up secure connection parameters...',
        icon: <Zap className="w-5 h-5" />,
        duration: 800,
        status: 'pending'
      },
      {
        id: 'dns',
        title: 'Resolving DNS',
        description: 'Resolving database hostname...',
        icon: <Globe className="w-5 h-5" />,
        duration: 600,
        status: 'pending'
      },
      {
        id: 'tcp',
        title: 'Opening TCP Connection',
        description: `Establishing TCP connection to ${databaseType === 'postgresql' ? 'port 5432' : 'port 27017'}...`,
        icon: <Wifi className="w-5 h-5" />,
        duration: 1200,
        status: 'pending'
      },
      {
        id: 'ssl',
        title: 'SSL Handshake',
        description: 'Performing secure SSL/TLS handshake...',
        icon: <Lock className="w-5 h-5" />,
        duration: 1000,
        status: 'pending'
      },
      {
        id: 'auth',
        title: 'Authentication',
        description: 'Authenticating with database server...',
        icon: <Shield className="w-5 h-5" />,
        duration: 900,
        status: 'pending'
      },
      {
        id: 'test',
        title: 'Connection Test',
        description: 'Testing database connectivity...',
        icon: <Database className="w-5 h-5" />,
        duration: 700,
        status: 'pending'
      },
      {
        id: 'session',
        title: 'Creating Session',
        description: 'Initializing secure session...',
        icon: <CheckCircle className="w-5 h-5" />,
        duration: 500,
        status: 'pending'
      }
    ];

    setSteps(baseSteps);
    setCurrentStep(0);
  }, [isVisible, databaseType]);

  useEffect(() => {
    if (!isVisible || steps.length === 0) return;

    const processSteps = async () => {
      for (let i = 0; i < steps.length; i++) {
        setCurrentStep(i);
        
        // Update current step to active
        setSteps(prev => prev.map((step, index) => 
          index === i ? { ...step, status: 'active' } : step
        ));

        // Wait for step duration
        await new Promise(resolve => setTimeout(resolve, steps[i].duration));

        // Update step to completed
        setSteps(prev => prev.map((step, index) => 
          index === i ? { ...step, status: 'completed' } : step
        ));
      }

      // All steps completed
      setTimeout(() => {
        onComplete?.();
      }, 500);
    };

    processSteps();
  }, [steps, isVisible, onComplete]);

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-2xl p-8 max-w-md w-full mx-4">
        <div className="text-center mb-6">
          <div className="flex items-center justify-center mb-4">
            <Database className="w-8 h-8 text-blue-600 mr-3" />
            <h2 className="text-xl font-bold text-gray-900">Connecting to Database</h2>
          </div>
          <p className="text-gray-600">Establishing secure connection...</p>
        </div>

        <div className="space-y-4">
          {steps.map((step, index) => (
            <div
              key={step.id}
              className={`flex items-center p-3 rounded-lg border transition-all duration-300 ${
                step.status === 'active'
                  ? 'border-blue-500 bg-blue-50'
                  : step.status === 'completed'
                  ? 'border-green-500 bg-green-50'
                  : 'border-gray-200 bg-gray-50'
              }`}
            >
              <div className={`flex items-center justify-center w-8 h-8 rounded-full mr-3 ${
                step.status === 'active'
                  ? 'bg-blue-500 text-white'
                  : step.status === 'completed'
                  ? 'bg-green-500 text-white'
                  : 'bg-gray-300 text-gray-600'
              }`}>
                {step.status === 'completed' ? (
                  <CheckCircle className="w-5 h-5" />
                ) : step.status === 'active' ? (
                  <div className="animate-spin">
                    <Clock className="w-5 h-5" />
                  </div>
                ) : (
                  step.icon
                )}
              </div>
              
              <div className="flex-1">
                <h3 className={`font-medium ${
                  step.status === 'active' ? 'text-blue-900' : 
                  step.status === 'completed' ? 'text-green-900' : 'text-gray-700'
                }`}>
                  {step.title}
                </h3>
                <p className={`text-sm ${
                  step.status === 'active' ? 'text-blue-700' : 
                  step.status === 'completed' ? 'text-green-700' : 'text-gray-500'
                }`}>
                  {step.description}
                </p>
              </div>

              {step.status === 'active' && (
                <div className="ml-2">
                  <div className="animate-pulse w-2 h-2 bg-blue-500 rounded-full"></div>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="mt-6 text-center">
          <div className="flex items-center justify-center text-sm text-gray-500">
            <div className="animate-spin mr-2">
              <Clock className="w-4 h-4" />
            </div>
            Step {currentStep + 1} of {steps.length}
          </div>
        </div>
      </div>
    </div>
  );
}
