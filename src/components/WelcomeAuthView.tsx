import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Compass,
  MapPin,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type { AuthSessionResponse, AuthUser, NicheCategoryId } from '../types';
import { api } from '../api/client';
import {
  COUNTRY_OPTIONS,
  getCitiesForState,
  getStatesForCountry,
} from '../constants/locationOptions';
import { NICHE_FOCUS_CATEGORIES } from '../constants/nicheFocus';
import {
  BotanicalWaveBackdrop,
  EcoBinIllustration,
  EcoLocationRadarIllustration,
  EcoSkipTruckIllustration,
  EcoValueChainIllustration,
} from './EcoIllustrations';

interface WelcomeAuthViewProps {
  initialStep?: 'welcome' | 'login' | 'register';
  promptReason?: string | null;
  onStep1Registered?: (session: AuthSessionResponse) => void;
  onAuthenticated: (session: AuthSessionResponse) => void;
  onBrowseAsGuest: () => void;
}

export function WelcomeAuthView({
  initialStep = 'welcome',
  promptReason,
  onStep1Registered,
  onAuthenticated,
  onBrowseAsGuest,
}: WelcomeAuthViewProps) {
  const [step, setStep] = useState<'welcome' | 'login' | 'register'>(initialStep);
  const [registerPage, setRegisterPage] = useState<1 | 2 | 3>(1);
  const [registeredSession, setRegisteredSession] = useState<AuthSessionResponse | null>(null);

  // Page 1: Credentials
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Page 2: Location
  const [country, setCountry] = useState('');
  const [stateProvince, setStateProvince] = useState('');
  const [city, setCity] = useState('');
  const [useLocationAsDefaultFilter, setUseLocationAsDefaultFilter] = useState(false);

  // Page 3: Niche Focus
  const [nicheCategory, setNicheCategory] = useState<NicheCategoryId>('waste_generators');
  const [nicheFocus, setNicheFocus] = useState<string>(
    NICHE_FOCUS_CATEGORIES[0].subOptions[0]
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!registeredSession) {
      setStep(initialStep);
      setRegisterPage(1);
      setUseLocationAsDefaultFilter(false);
      setError(null);
    }
  }, [initialStep, registeredSession]);

  const activeCategoryObj =
    NICHE_FOCUS_CATEGORIES.find((c) => c.id === nicheCategory) ||
    NICHE_FOCUS_CATEGORIES[0];

  const availableStates = getStatesForCountry(country);
  const availableCities = getCitiesForState(country, stateProvince);

  const handleSelectCountry = (nextCountry: string) => {
    setCountry(nextCountry);
    setStateProvince('');
    setCity('');
    setError(null);
  };

  const handleSelectState = (nextState: string) => {
    setStateProvince(nextState);
    setCity('');
    setError(null);
  };

  const handleSelectCategory = (categoryId: NicheCategoryId) => {
    setNicheCategory(categoryId);
    const cat = NICHE_FOCUS_CATEGORIES.find((c) => c.id === categoryId);
    if (cat && !cat.subOptions.includes(nicheFocus)) {
      setNicheFocus(cat.subOptions[0]);
    }
  };

  const handleNextFromPage1 = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (displayName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please confirm your password.');
      return;
    }

    setSubmitting(true);
    try {
      let session = await api.auth.register({
        email: trimmedEmail,
        password,
        displayName: displayName.trim(),
        accountType: 'community_member',
      });
      if (!session?.token || !session?.user?.id) {
        session = await api.auth.login({
          email: trimmedEmail,
          password,
        });
      }
      await api.auth.me(session.token);
      setPassword('');
      setConfirmPassword('');
      setRegisteredSession(session);
      onStep1Registered?.(session);
      setRegisterPage(2);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Sign up did not complete. Please check your details and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleNextFromPage2 = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!registeredSession?.token) {
      setError('Please create your account first before continuing.');
      setRegisterPage(1);
      return;
    }
    if (!country) {
      setError('Please select your country.');
      return;
    }
    if (!stateProvince) {
      setError('Please select your state or province.');
      return;
    }
    if (!city) {
      setError('Please select your city.');
      return;
    }

    setSubmitting(true);
    try {
      const updatedSession = await api.auth.updateProfile(
        {
          country: country.trim(),
          stateProvince: stateProvince.trim(),
          suburb: city.trim(),
          useLocationAsDefaultFilter,
        },
        registeredSession.token
      );
      setRegisteredSession(updatedSession);
      onStep1Registered?.(updatedSession);
      setRegisterPage(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save your location right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const session = await api.auth.login({
        email: trimmedEmail,
        password,
      });
      setPassword('');
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!registeredSession?.token) {
      setError('Please create your account and sign in first.');
      setRegisterPage(1);
      return;
    }
    if (!country.trim() || !stateProvince.trim() || !city.trim()) {
      setError('Please complete your country, state/province, and city.');
      setRegisterPage(2);
      return;
    }

    setSubmitting(true);
    try {
      const updatedSession = await api.auth.updateProfile(
        {
          accountType: 'community_member',
          country: country.trim(),
          stateProvince: stateProvince.trim(),
          suburb: city.trim(),
          nicheCategory,
          nicheFocus,
          useLocationAsDefaultFilter,
        },
        registeredSession.token
      );
      setRegisteredSession(null);
      onAuthenticated(updatedSession);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save your profile right now.');
    } finally {
      setSubmitting(false);
    }
  };

  // Spatial swap logic:
  // - Welcome: Form Right, Visual Left (EcoBinIllustration)
  // - Login: Form Left, Visual Right (EcoSkipTruckIllustration)
  // - Sign Up Page 1 (Credentials): Form Left, Visual Right (EcoSkipTruckIllustration)
  // - Sign Up Page 2 (Location): Form Right, Visual Left (EcoLocationRadarIllustration)
  // - Sign Up Page 3 (Niche Focus): Form Left, Visual Right (EcoValueChainIllustration)
  const formOnLeft =
    step === 'login' || (step === 'register' && (registerPage === 1 || registerPage === 3));

  const visualSceneKey =
    step === 'welcome'
      ? 'welcome'
      : step === 'login'
      ? 'login'
      : `register-step-${registerPage}`;

  const handleBackAction = () => {
    setError(null);
    if (step === 'register' && registerPage === 3) {
      setRegisterPage(2);
      return;
    }
    if (step === 'register' && registerPage === 2) {
      if (registeredSession) {
        const session = registeredSession;
        setRegisteredSession(null);
        onAuthenticated(session);
        return;
      }
      setRegisterPage(1);
      return;
    }
    setStep('welcome');
    setRegisterPage(1);
  };

  return (
    <div className="auth-no-scrollbars flex-1 min-h-0 w-full bg-[#B5D294] flex flex-col md:block relative overflow-y-auto overflow-x-hidden no-scrollbar md:overflow-hidden">
      {/* Visual Stage: Alternates smoothly opposite the Form Card on every page */}
      <div
        className={`relative z-10 flex flex-col items-center justify-between px-6 overflow-hidden bg-[#B5D294] shrink-0 transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform md:absolute md:inset-y-0 md:left-0 md:w-[60%] md:py-10 lg:py-12 md:px-10 lg:px-12 ${
          formOnLeft
            ? 'pt-6 pb-4 md:translate-x-[66.666667%] md:pl-[7%] md:pr-8'
            : 'pt-8 pb-5 md:translate-x-0 md:pr-[7%] md:pl-8'
        }`}
      >
        <BotanicalWaveBackdrop className="absolute inset-0 w-full h-full" />

        <div
          key={`copy-${visualSceneKey}`}
          className="cc-auth-reveal relative z-10 text-center max-w-md mx-auto space-y-2"
        >
          <p className="text-xs font-semibold tracking-wide text-[#28643E]">
            {step === 'welcome' && 'Eco&Clean · Global Community'}
            {step === 'login' && 'Eco&Clean · Member Access'}
            {step === 'register' && registerPage === 1 && 'Step 1 of 3 · Account Security'}
            {step === 'register' && registerPage === 2 && 'Step 2 of 3 · Local Network'}
            {step === 'register' && registerPage === 3 && 'Step 3 of 3 · Value Chain Role'}
          </p>

          <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#111512] leading-[1.12] [text-wrap:balance]">
            {step === 'welcome' && (
              <>
                Keep our <span className="text-[#28643E]">living</span> world thriving.
              </>
            )}
            {step === 'login' && (
              <>
                Back to your <span className="text-[#28643E]">green</span> hub.
              </>
            )}
            {step === 'register' && registerPage === 1 && (
              <>
                Create your <span className="text-[#28643E]">verified</span> pass.
              </>
            )}
            {step === 'register' && registerPage === 2 && (
              <>
                Pinpoint your <span className="text-[#28643E]">local</span> hub.
              </>
            )}
            {step === 'register' && registerPage === 3 && (
              <>
                Choose your <span className="text-[#28643E]">niche</span> focus.
              </>
            )}
          </h1>
        </div>

        <div className="relative z-10 my-3 sm:my-4 md:my-auto flex items-center justify-center">
          <div key={visualSceneKey} className="cc-visual-swap flex items-center justify-center">
            {step === 'welcome' && (
              <EcoBinIllustration className="w-52 h-52 sm:w-68 sm:h-68 lg:w-88 lg:h-88 drop-shadow-sm" />
            )}
            {step === 'login' && (
              <EcoSkipTruckIllustration className="w-44 h-44 sm:w-56 sm:h-56 md:w-72 md:h-72 lg:w-88 lg:h-88 drop-shadow-sm" />
            )}
            {step === 'register' && registerPage === 1 && (
              <EcoSkipTruckIllustration className="w-44 h-44 sm:w-56 sm:h-56 md:w-72 md:h-72 lg:w-88 lg:h-88 drop-shadow-sm" />
            )}
            {step === 'register' && registerPage === 2 && (
              <EcoLocationRadarIllustration className="w-44 h-44 sm:w-56 sm:h-56 md:w-72 md:h-72 lg:w-88 lg:h-88 drop-shadow-sm" />
            )}
            {step === 'register' && registerPage === 3 && (
              <EcoValueChainIllustration
                activeCategory={nicheCategory}
                className="w-44 h-44 sm:w-56 sm:h-56 md:w-72 md:h-72 lg:w-88 lg:h-88 drop-shadow-sm"
              />
            )}
          </div>
        </div>

        <p className="hidden md:block relative z-10 text-xs font-medium text-[#1E3B25]/85 text-center max-w-md">
          {step === 'welcome' &&
            'Join neighbors protecting parks, waterways, and streets—recycle smarter, trade sorted materials, and power local cleanups.'}
          {step === 'login' &&
            'Connect sorted household recyclables with verified hubs and organize cleanups right in your neighborhood.'}
          {step === 'register' &&
            registerPage === 1 &&
            'Join Eco&Clean to connect household waste, skip haulage hubs, recyclers, and neighborhood cleanups.'}
          {step === 'register' &&
            registerPage === 2 &&
            'Your country, state/province, and city match you with nearby collectors, buy-back hubs, and neighborhood cleanups.'}
          {step === 'register' &&
            registerPage === 3 &&
            `${activeCategoryObj.title}: ${nicheFocus}`}
        </p>
      </div>

      {/* Crisp White Curved Form Card: Smoothly glides Left / Right per page */}
      <div
        className={`relative z-20 flex-1 bg-white flex flex-col justify-between px-6 sm:px-9 lg:px-11 py-7 md:py-9 overflow-y-auto no-scrollbar transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform md:absolute md:inset-y-0 md:left-0 md:w-[45%] rounded-t-[36px] md:rounded-t-none shadow-[0_-10px_35px_-12px_rgba(17,21,18,0.12)] ${
          formOnLeft
            ? 'md:translate-x-0 md:rounded-r-[40px] md:rounded-l-none md:shadow-[12px_0_36px_-14px_rgba(17,21,18,0.12)]'
            : 'md:translate-x-[122.222222%] md:rounded-l-[40px] md:rounded-r-none md:shadow-[-12px_0_36px_-14px_rgba(17,21,18,0.12)]'
        }`}
      >
        <div
          className={`w-full mx-auto my-auto space-y-5 ${
            step === 'register' && registerPage === 3 ? 'max-w-md' : 'max-w-sm'
          }`}
        >
          {step === 'welcome' ? (
            <div key="welcome-panel" className="cc-auth-reveal text-center space-y-6">
              <div className="space-y-2">
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111512]">
                  Welcome to <span className="text-[#4E8C56]">Eco&Clean</span>
                </h2>
                <p className="text-sm text-[#5E6B5C] leading-relaxed max-w-xs mx-auto">
                  Trade recyclables across the full circular value chain and join community cleanups near you.
                </p>
              </div>

              <div className="space-y-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep('login');
                  }}
                  className="w-full h-12 rounded-full bg-[#111512] hover:bg-[#232A25] active:scale-[0.99] text-white text-sm font-semibold transition-all cursor-pointer shadow-sm"
                >
                  Get Started · Login
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setRegisterPage(1);
                    setStep('register');
                  }}
                  className="w-full h-12 rounded-full bg-white hover:bg-[#F4F8EE] active:scale-[0.99] text-[#111512] border border-[#C8D7B2] text-sm font-semibold transition-all cursor-pointer"
                >
                  Create Account
                </button>
              </div>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={onBrowseAsGuest}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-semibold text-[#28643E] hover:text-[#1B4A2D] rounded-full hover:bg-[#F4F8EE] transition-colors cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Explore Home Page as Guest</span>
                </button>
              </div>
            </div>
          ) : (
            <div key={`panel-${step}-${step === 'register' ? registerPage : 'login'}`} className="cc-auth-reveal space-y-4">
              {/* Top Bar: Back & Login / Sign Up Switcher */}
              <div className="flex items-center justify-between gap-2">
                {step === 'register' && registerPage === 2 && registeredSession ? (
                  <button
                    type="button"
                    onClick={handleBackAction}
                    className="inline-flex items-center gap-1.5 py-1.5 pr-3 text-xs font-semibold text-[#28643E] hover:text-[#111512] cursor-pointer"
                  >
                    <span>Skip setup for now</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleBackAction}
                    className="inline-flex items-center gap-1.5 py-1.5 pr-3 text-xs font-semibold text-[#5E6B5C] hover:text-[#111512] cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>{step === 'register' && registerPage > 1 ? 'Previous' : 'Back'}</span>
                  </button>
                )}

                {!registeredSession && (
                  <div className="inline-flex items-center gap-1 p-1 bg-[#F4F8EE] border border-[#DCE7CE] rounded-full">
                    <button
                      type="button"
                      onClick={() => {
                        setStep('login');
                        setError(null);
                      }}
                      className={`px-3.5 py-1 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                        step === 'login' ? 'bg-[#111512] text-white' : 'text-[#5E6B5C]'
                      }`}
                    >
                      Login
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setStep('register');
                        setError(null);
                      }}
                      className={`px-3.5 py-1 text-xs font-semibold rounded-full transition-colors cursor-pointer ${
                        step === 'register' ? 'bg-[#111512] text-white' : 'text-[#5E6B5C]'
                      }`}
                    >
                      Sign Up
                    </button>
                  </div>
                )}
              </div>

              {/* Step Progress Bar for Create Account */}
              {step === 'register' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#5E6B5C]">
                    <span>
                      {registerPage === 1 && '1. Account Details'}
                      {registerPage === 2 && '2. Country, State & City'}
                      {registerPage === 3 && '3. Niche Focus'}
                    </span>
                    <span className="tabular-nums text-[#28643E]">{registerPage} / 3</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[1, 2, 3].map((idx) => (
                      <div
                        key={idx}
                        className={`h-1.5 rounded-full transition-colors duration-300 ${
                          idx <= registerPage ? 'bg-[#28643E]' : 'bg-[#E5EFE0]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Step Heading */}
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-bold tracking-tight text-[#111512]">
                  {step === 'login' && 'Hello again'}
                  {step === 'register' && registerPage === 1 && 'Create your account'}
                  {step === 'register' && registerPage === 2 && 'Where are you based?'}
                  {step === 'register' && registerPage === 3 && 'Select your niche focus'}
                </h2>
                <p className="text-xs text-[#5E6B5C]">
                  {step === 'login' &&
                    'Sign in to report spots, manage your cleanups, and trade recyclables.'}
                  {step === 'register' &&
                    registerPage === 1 &&
                    'Enter your name, email address, and choose a secure password.'}
                  {step === 'register' &&
                    registerPage === 2 &&
                    'Help local recyclers and cleanup hosts connect within your city.'}
                  {step === 'register' &&
                    registerPage === 3 &&
                    'Choose the role in the waste & recycling ecosystem that matches you best.'}
                </p>
              </div>

              {step === 'register' && registeredSession && registerPage > 1 && (
                <div className="p-2.5 bg-[#EAF4DF] border border-[#B5D294] rounded-2xl text-xs font-medium text-[#1E3B25] flex items-center gap-2">
                  <Check className="w-4 h-4 text-[#28643E] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    Signed in as <strong>{registeredSession.user.email}</strong>
                  </span>
                </div>
              )}

              {promptReason && !registeredSession && (
                <div className="p-3 bg-[#F4F8EE] border border-[#C8D7B2] rounded-2xl text-xs font-medium text-[#1E3B25]">
                  {promptReason}
                </div>
              )}

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-xs font-medium text-red-800">
                  {error}
                </div>
              )}

              {/* LOGIN FORM */}
              {step === 'login' && (
                <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="login-email"
                      className="block text-xs font-semibold text-[#111512] mb-1"
                    >
                      Email Address
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 px-4 text-sm bg-white border border-[#C8D7B2] rounded-full text-[#111512] placeholder:text-[#8E9B87] focus:outline-none focus:border-[#28643E]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-semibold text-[#111512] mb-1"
                    >
                      Password
                    </label>
                    <input
                      id="login-password"
                      type="password"
                      required
                      minLength={6}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full h-11 px-4 text-sm bg-white border border-[#C8D7B2] rounded-full text-[#111512] placeholder:text-[#8E9B87] focus:outline-none focus:border-[#28643E]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-12 rounded-full bg-[#111512] hover:bg-[#232A25] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {submitting ? 'Please wait...' : 'Login'}
                  </button>
                </form>
              )}

              {/* CREATE ACCOUNT STEP 1: Name, Email, Password, Password Confirm */}
              {step === 'register' && registerPage === 1 && (
                <form onSubmit={handleNextFromPage1} className="space-y-3">
                  <div>
                    <label
                      htmlFor="reg-name"
                      className="block text-xs font-semibold text-[#111512] mb-1"
                    >
                      Full Name
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      required
                      autoComplete="name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g., Alex Rivera"
                      className="w-full h-11 px-4 text-sm bg-white border border-[#C8D7B2] rounded-full text-[#111512] placeholder:text-[#8E9B87] focus:outline-none focus:border-[#28643E]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-email"
                      className="block text-xs font-semibold text-[#111512] mb-1"
                    >
                      Email Address
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full h-11 px-4 text-sm bg-white border border-[#C8D7B2] rounded-full text-[#111512] placeholder:text-[#8E9B87] focus:outline-none focus:border-[#28643E]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-password"
                      className="block text-xs font-semibold text-[#111512] mb-1"
                    >
                      Password
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full h-11 px-4 text-sm bg-white border border-[#C8D7B2] rounded-full text-[#111512] placeholder:text-[#8E9B87] focus:outline-none focus:border-[#28643E]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="reg-password-confirm"
                      className="block text-xs font-semibold text-[#111512] mb-1"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="reg-password-confirm"
                      type="password"
                      required
                      minLength={6}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className={`w-full h-11 px-4 text-sm bg-white border rounded-full text-[#111512] placeholder:text-[#8E9B87] focus:outline-none ${
                        confirmPassword && confirmPassword !== password
                          ? 'border-red-400 focus:border-red-500'
                          : 'border-[#C8D7B2] focus:border-[#28643E]'
                      }`}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-12 mt-1 rounded-full bg-[#111512] hover:bg-[#232A25] disabled:opacity-60 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>
                      {submitting ? 'Creating account & signing in...' : 'Create Account & Continue'}
                    </span>
                    {!submitting && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </form>
              )}

              {/* CREATE ACCOUNT STEP 2: Country, State/Province, City (Select-only) */}
              {step === 'register' && registerPage === 2 && (
                <form onSubmit={handleNextFromPage2} className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="reg-country"
                      className="block text-xs font-semibold text-[#111512] mb-1"
                    >
                      Country
                    </label>
                    <div className="relative">
                      <select
                        id="reg-country"
                        required
                        value={country}
                        onChange={(e) => handleSelectCountry(e.target.value)}
                        className={`w-full h-11 pl-4 pr-10 text-sm bg-white border border-[#C8D7B2] rounded-full appearance-none focus:outline-none focus:border-[#28643E] cursor-pointer ${
                          country ? 'text-[#111512]' : 'text-[#8E9B87]'
                        }`}
                      >
                        <option value="" disabled>
                          Select your country
                        </option>
                        {COUNTRY_OPTIONS.map((c) => (
                          <option key={c} value={c} className="text-[#111512]">
                            {c}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="w-4 h-4 text-[#5E6B5C] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-state"
                      className="block text-xs font-semibold text-[#111512] mb-1"
                    >
                      State / Province
                    </label>
                    <div className="relative">
                      <select
                        id="reg-state"
                        required
                        disabled={!country}
                        value={stateProvince}
                        onChange={(e) => handleSelectState(e.target.value)}
                        className={`w-full h-11 pl-4 pr-10 text-sm border border-[#C8D7B2] rounded-full appearance-none focus:outline-none focus:border-[#28643E] ${
                          !country
                            ? 'bg-[#F4F8EE] text-[#8E9B87] cursor-not-allowed'
                            : stateProvince
                            ? 'bg-white text-[#111512] cursor-pointer'
                            : 'bg-white text-[#8E9B87] cursor-pointer'
                        }`}
                      >
                        <option value="" disabled>
                          {country ? 'Select your state or province' : 'Select a country first'}
                        </option>
                        {availableStates.map((st) => (
                          <option key={st} value={st} className="text-[#111512]">
                            {st}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="w-4 h-4 text-[#5E6B5C] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-city"
                      className="block text-xs font-semibold text-[#111512] mb-1"
                    >
                      City
                    </label>
                    <div className="relative">
                      <select
                        id="reg-city"
                        required
                        disabled={!stateProvince}
                        value={city}
                        onChange={(e) => {
                          setCity(e.target.value);
                          setError(null);
                        }}
                        className={`w-full h-11 pl-4 pr-10 text-sm border border-[#C8D7B2] rounded-full appearance-none focus:outline-none focus:border-[#28643E] ${
                          !stateProvince
                            ? 'bg-[#F4F8EE] text-[#8E9B87] cursor-not-allowed'
                            : city
                            ? 'bg-white text-[#111512] cursor-pointer'
                            : 'bg-white text-[#8E9B87] cursor-pointer'
                        }`}
                      >
                        <option value="" disabled>
                          {stateProvince
                            ? 'Select your city'
                            : 'Select a state or province first'}
                        </option>
                        {availableCities.map((ct) => (
                          <option key={ct} value={ct} className="text-[#111512]">
                            {ct}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="w-4 h-4 text-[#5E6B5C] absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  <label
                    htmlFor="reg-default-location-filter"
                    className={`p-3 rounded-2xl border flex items-start gap-2.5 cursor-pointer transition-colors select-none ${
                      useLocationAsDefaultFilter
                        ? 'bg-[#EAF4DF] border-[#28643E]'
                        : 'bg-[#F4F8EE] border-[#DCE7CE] hover:border-[#A9C689]'
                    }`}
                  >
                    <input
                      id="reg-default-location-filter"
                      type="checkbox"
                      checked={useLocationAsDefaultFilter}
                      onChange={(e) => setUseLocationAsDefaultFilter(e.target.checked)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={`w-[18px] h-[18px] mt-0.5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        useLocationAsDefaultFilter
                          ? 'bg-[#28643E] border-[#28643E] text-white'
                          : 'bg-white border-[#9BB589]'
                      }`}
                    >
                      {useLocationAsDefaultFilter && <Check className="w-3 h-3" strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 space-y-0.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111512]">
                        <MapPin className="w-3.5 h-3.5 text-[#28643E] shrink-0" aria-hidden="true" />
                        <span>Use this location as my default filter</span>
                      </span>
                      <span className="block text-[11px] text-[#4D5E4E] leading-snug">
                        Filter Map pins and Notifications to{' '}
                        {city && country ? `${city}, ${country}` : country || 'your selected area'} automatically.
                      </span>
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-12 rounded-full bg-[#111512] hover:bg-[#232A25] disabled:opacity-60 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{submitting ? 'Saving location...' : 'Next · Niche Focus'}</span>
                    {!submitting && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </form>
              )}

              {/* CREATE ACCOUNT STEP 3: 6 Waste & Recycling Niche Categories */}
              {step === 'register' && registerPage === 3 && (
                <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                  <div className="space-y-2 max-h-[44vh] overflow-y-auto no-scrollbar pr-1">
                    {NICHE_FOCUS_CATEGORIES.map((category) => {
                      const isSelected = nicheCategory === category.id;
                      return (
                        <div
                          key={category.id}
                          className={`rounded-2xl border transition-all ${
                            isSelected
                              ? 'bg-[#F4F8EE] border-[#28643E] shadow-xs'
                              : 'bg-white border-[#DCE7CE] hover:border-[#9CC088]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleSelectCategory(category.id)}
                            className="w-full p-3 text-left flex items-start justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#111512] leading-snug">
                                {category.title}
                              </p>
                              <p className="text-[11px] text-[#5E6B5C] leading-snug mt-0.5">
                                {category.summary}
                              </p>
                            </div>
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 border ${
                                isSelected
                                  ? 'bg-[#28643E] border-[#28643E] text-white'
                                  : 'bg-white border-[#C8D7B2]'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3" aria-hidden="true" />}
                            </span>
                          </button>

                          {isSelected && (
                            <div className="px-3 pb-3 pt-1 border-t border-[#DCE7CE]/80 flex flex-wrap gap-1.5">
                              {category.subOptions.map((option) => {
                                const activeOpt = nicheFocus === option;
                                return (
                                  <button
                                    key={option}
                                    type="button"
                                    onClick={() => setNicheFocus(option)}
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer ${
                                      activeOpt
                                        ? 'bg-[#111512] text-white'
                                        : 'bg-white text-[#28643E] border border-[#C8D7B2] hover:bg-[#EAF3DD]'
                                    }`}
                                  >
                                    {option}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="px-3 py-2 rounded-2xl bg-[#F4F8EE] border border-[#DCE7CE] flex items-center gap-2 text-[11px] text-[#1E3B25]">
                    <Sparkles className="w-3.5 h-3.5 text-[#28643E] shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      Focus: <strong>{activeCategoryObj.title}</strong> · {nicheFocus}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-12 rounded-full bg-[#111512] hover:bg-[#232A25] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {submitting ? 'Saving profile...' : 'Complete Setup'}
                  </button>
                </form>
              )}

              <div className="pt-0.5 flex items-center justify-center">
                {registeredSession ? (
                  <button
                    type="button"
                    onClick={() => {
                      const session = registeredSession;
                      setRegisteredSession(null);
                      onAuthenticated(session);
                    }}
                    className="text-xs font-semibold text-[#28643E] hover:text-[#1B4A2D] py-1 cursor-pointer"
                  >
                    Skip setup & enter app
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onBrowseAsGuest}
                    className="text-xs font-semibold text-[#28643E] hover:text-[#1B4A2D] py-1 cursor-pointer"
                  >
                    Continue browsing as guest
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="max-w-sm mx-auto w-full pt-4 flex items-center justify-center gap-1.5 text-[11px] text-[#5E6B5C]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#28643E] shrink-0" aria-hidden="true" />
          <span>Row-Level Security protects your spots, RSVPs, and rosters</span>
        </div>
      </div>
    </div>
  );
}

interface LogoutConfirmViewProps {
  currentUser: AuthUser | null;
  loggingOut: boolean;
  onConfirmLogout: () => void;
  onCancel: () => void;
}

export function LogoutConfirmView({
  currentUser,
  loggingOut,
  onConfirmLogout,
  onCancel,
}: LogoutConfirmViewProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-confirm-title"
      className="auth-no-scrollbars flex-1 min-h-0 w-full bg-[#B5D294] flex flex-col md:block relative overflow-y-auto overflow-x-hidden no-scrollbar md:overflow-hidden"
    >
      {/* Visual Stage: Matches Login Form layout (Right on Desktop, Top on Mobile) */}
      <div className="relative z-10 flex flex-col items-center justify-between px-6 overflow-hidden bg-[#B5D294] shrink-0 pt-6 pb-4 md:absolute md:inset-y-0 md:left-0 md:w-[60%] md:py-10 lg:py-12 md:translate-x-[66.666667%] md:pl-[7%] md:pr-8">
        <BotanicalWaveBackdrop className="absolute inset-0 w-full h-full" />

        <div className="cc-auth-reveal relative z-10 text-center max-w-md mx-auto space-y-2">
          <p className="text-xs font-semibold tracking-wide text-[#28643E]">
            Eco&amp;Clean · Member Session
          </p>
          <h1 className="font-display text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#111512] leading-[1.12] [text-wrap:balance]">
            Heading out for <span className="text-[#28643E]">now</span>?
          </h1>
        </div>

        <div className="relative z-10 my-3 sm:my-4 md:my-auto flex items-center justify-center">
          <div className="cc-visual-swap flex items-center justify-center">
            <EcoSkipTruckIllustration className="w-44 h-44 sm:w-56 sm:h-56 md:w-72 md:h-72 lg:w-88 lg:h-88 drop-shadow-sm" />
          </div>
        </div>

        <p className="hidden md:block relative z-10 text-xs font-medium text-[#1E3B25]/85 text-center max-w-md">
          You can sign back in anytime to manage your listed companies, cleanup jobs, reported spots,
          or recyclable listings.
        </p>
      </div>

      {/* Crisp White Curved Card: Matches Login Form Panel */}
      <div className="relative z-20 flex-1 bg-white flex flex-col justify-between px-6 sm:px-9 lg:px-11 py-7 md:py-9 overflow-y-auto no-scrollbar md:absolute md:inset-y-0 md:left-0 md:w-[45%] rounded-t-[36px] md:rounded-t-none md:translate-x-0 md:rounded-r-[40px] md:rounded-l-none shadow-[0_-10px_35px_-12px_rgba(17,21,18,0.12)] md:shadow-[12px_0_36px_-14px_rgba(17,21,18,0.12)]">
        <div className="w-full max-w-sm mx-auto my-auto space-y-5">
          <div className="cc-auth-reveal space-y-5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={loggingOut}
                onClick={onCancel}
                className="inline-flex items-center gap-1.5 py-1.5 pr-3 text-xs font-semibold text-[#5E6B5C] hover:text-[#111512] disabled:opacity-50 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Back</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <h2
                id="logout-confirm-title"
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111512]"
              >
                Sign out of <span className="text-[#4E8C56]">Eco&amp;Clean</span>?
              </h2>
              <p className="text-xs sm:text-sm text-[#5E6B5C] leading-relaxed">
                You&apos;ll need to sign back in to manage your listed companies, cleanup jobs,
                reported spots, or recyclable listings.
              </p>
            </div>

            {currentUser && (
              <div className="p-3 bg-[#F4F8EE] border border-[#C8D7B2] rounded-2xl text-xs text-[#1E3B25] flex items-center gap-2.5">
                <UserCheck className="w-4 h-4 text-[#28643E] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-semibold text-[#111512] truncate">
                    Signed in as {currentUser.displayName}
                  </p>
                  {currentUser.email && (
                    <p className="text-[11px] text-[#5E6B5C] truncate">{currentUser.email}</p>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-3 pt-1">
              <button
                type="button"
                disabled={loggingOut}
                onClick={onConfirmLogout}
                className="w-full h-12 rounded-full bg-[#111512] hover:bg-[#232A25] active:scale-[0.99] disabled:opacity-60 text-white text-sm font-semibold transition-all cursor-pointer shadow-sm"
              >
                {loggingOut ? 'Signing out...' : 'Sign Out'}
              </button>

              <button
                type="button"
                disabled={loggingOut}
                onClick={onCancel}
                className="w-full h-12 rounded-full bg-white hover:bg-[#F4F8EE] active:scale-[0.99] disabled:opacity-50 text-[#111512] border border-[#C8D7B2] text-sm font-semibold transition-all cursor-pointer"
              >
                Stay Signed In
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
