import React, { useState } from 'react';
import { Eye, EyeOff, ArrowRight, ArrowLeft } from 'lucide-react';
import { WaveBackground } from './wave-background';

interface SignUpData {
  // Step 1: Basic Info
  email: string;
  password: string;
  confirmPassword: string;
  
  // Step 2: Personal Info
  firstName: string;
  lastName: string;
  dateOfBirth: string;
}

interface MultiStepSignUpProps {
  onComplete?: (data: SignUpData) => void;
  onSignIn?: () => void;
}

const GlassInputWrapper = ({ children }: { children: React.ReactNode }) => (
  <div className="rounded-2xl border border-border bg-foreground/5 backdrop-blur-sm transition-colors focus-within:border-violet-400/70 focus-within:bg-violet-500/10">
    {children}
  </div>
);

export const MultiStepSignUp: React.FC<MultiStepSignUpProps> = ({ onComplete, onSignIn }) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
  const [formData, setFormData] = useState<SignUpData>({
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
    dateOfBirth: '',
  });

  const totalSteps = 2;

  const handleInputChange = (field: keyof SignUpData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleNext = () => {
    if (currentStep < totalSteps) {
      setCurrentStep(prev => prev + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(prev => prev - 1);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentStep === totalSteps) {
      onComplete?.(formData);
    }
  };

  const isStepValid = () => {
    switch (currentStep) {
      case 1:
        return formData.email && formData.password && formData.password === formData.confirmPassword && formData.password.length >= 8;
      case 2:
        return formData.firstName && formData.lastName && formData.dateOfBirth;
      default:
        return false;
    }
  };

  return (
    <div className="h-[100dvh] flex flex-col md:flex-row font-geist w-[100dvw]">
      {/* Left column: signup form */}
      <section className="flex-1 flex items-center justify-center p-8 overflow-y-auto">
        <div className="w-full max-w-md">
          <div className="flex flex-col gap-6">
            {/* Header */}
            <div className="animate-element animate-delay-100">
              <h1 className="text-4xl md:text-5xl font-semibold leading-tight">
                <span className="font-light text-foreground tracking-tighter">Join <span className="font-semibold">Think</span></span>
              </h1>
              <p className="text-muted-foreground mt-2">Create your account and start learning</p>
            </div>

            {/* Progress Indicator */}
            <div className="animate-element animate-delay-200 flex items-center gap-2">
              {[1, 2].map((step) => (
                <div key={step} className="flex items-center flex-1">
                  <div className={`h-2 rounded-full flex-1 transition-all duration-300 ${
                    step <= currentStep ? 'bg-violet-500' : 'bg-zinc-700'
                  }`} />
                  {step < totalSteps && <div className="w-2" />}
                </div>
              ))}
            </div>

            <form className="space-y-5" onSubmit={handleSubmit}>
              {/* Step 1: Account Credentials */}
              {currentStep === 1 && (
                <div className="space-y-5">
                  <div className="animate-element animate-delay-300">
                    <label className="text-sm font-medium text-muted-foreground">Email Address</label>
                    <GlassInputWrapper>
                      <input
                        type="email"
                        value={formData.email}
                        onChange={(e) => handleInputChange('email', e.target.value)}
                        placeholder="Enter your email address"
                        className="w-full bg-transparent text-sm p-4 rounded-2xl focus:outline-none"
                        required
                      />
                    </GlassInputWrapper>
                  </div>

                  <div className="animate-element animate-delay-400">
                    <label className="text-sm font-medium text-muted-foreground">Password</label>
                    <GlassInputWrapper>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={formData.password}
                          onChange={(e) => handleInputChange('password', e.target.value)}
                          placeholder="Create a strong password"
                          className="w-full bg-transparent text-sm p-4 pr-12 rounded-2xl focus:outline-none"
                          required
                          minLength={8}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute inset-y-0 right-3 flex items-center"
                        >
                          {showPassword ? (
                            <EyeOff className="w-5 h-5 text-muted-foreground hover:text-foreground transition-colors" />
                          ) : (
                            <Eye className="w-5 h-5 text-muted-foreground hover:text-foreground transition-colors" />
                          )}
                        </button>
                      </div>
                    </GlassInputWrapper>
                    <p className="text-xs text-muted-foreground mt-1">Must be at least 8 characters</p>
                  </div>

                  <div className="animate-element animate-delay-500">
                    <label className="text-sm font-medium text-muted-foreground">Confirm Password</label>
                    <GlassInputWrapper>
                      <div className="relative">
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={formData.confirmPassword}
                          onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
                          placeholder="Confirm your password"
                          className="w-full bg-transparent text-sm p-4 pr-12 rounded-2xl focus:outline-none"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute inset-y-0 right-3 flex items-center"
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="w-5 h-5 text-muted-foreground hover:text-foreground transition-colors" />
                          ) : (
                            <Eye className="w-5 h-5 text-muted-foreground hover:text-foreground transition-colors" />
                          )}
                        </button>
                      </div>
                    </GlassInputWrapper>
                    {formData.confirmPassword && formData.password !== formData.confirmPassword && (
                      <p className="text-xs text-red-500 mt-1">Passwords do not match</p>
                    )}
                  </div>
                </div>
              )}

              {/* Step 2: Personal Information */}
              {currentStep === 2 && (
                <div className="space-y-5">
                  <div className="animate-element animate-delay-300">
                    <label className="text-sm font-medium text-muted-foreground">First Name</label>
                    <GlassInputWrapper>
                      <input
                        type="text"
                        value={formData.firstName}
                        onChange={(e) => handleInputChange('firstName', e.target.value)}
                        placeholder="Enter your first name"
                        className="w-full bg-transparent text-sm p-4 rounded-2xl focus:outline-none"
                        required
                      />
                    </GlassInputWrapper>
                  </div>

                  <div className="animate-element animate-delay-400">
                    <label className="text-sm font-medium text-muted-foreground">Last Name</label>
                    <GlassInputWrapper>
                      <input
                        type="text"
                        value={formData.lastName}
                        onChange={(e) => handleInputChange('lastName', e.target.value)}
                        placeholder="Enter your last name"
                        className="w-full bg-transparent text-sm p-4 rounded-2xl focus:outline-none"
                        required
                      />
                    </GlassInputWrapper>
                  </div>

                  <div className="animate-element animate-delay-500">
                    <label className="text-sm font-medium text-muted-foreground">Date of Birth</label>
                    <GlassInputWrapper>
                      <input
                        type="date"
                        value={formData.dateOfBirth}
                        onChange={(e) => handleInputChange('dateOfBirth', e.target.value)}
                        className="w-full bg-transparent text-sm p-4 rounded-2xl focus:outline-none"
                        required
                      />
                    </GlassInputWrapper>
                  </div>
                </div>
              )}

              {/* Navigation Buttons */}
              <div className="flex gap-3 pt-4">
                {currentStep > 1 && (
                  <button
                    type="button"
                    onClick={handleBack}
                    className="flex-1 flex items-center justify-center gap-2 rounded-2xl border border-border py-4 font-medium hover:bg-secondary transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </button>
                )}
                
                {currentStep < totalSteps ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    disabled={!isStepValid()}
                    className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!isStepValid()}
                    className="flex-1 rounded-2xl bg-primary py-4 font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Create Account
                  </button>
                )}
              </div>
            </form>

            <p className="animate-element animate-delay-900 text-center text-sm text-muted-foreground">
              Already have an account?{' '}
              <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  onSignIn?.();
                }}
                className="text-violet-400 hover:underline transition-colors"
              >
                Sign In
              </a>
            </p>
          </div>
        </div>
      </section>

      {/* Right column: wave animation */}
      <section className="hidden md:block flex-1 relative p-4">
        <div className="animate-slide-right animate-delay-300 absolute inset-4 rounded-3xl overflow-hidden" style={{ backgroundColor: '#0a0a0a' }}>
          <WaveBackground />
        </div>
      </section>
    </div>
  );
};