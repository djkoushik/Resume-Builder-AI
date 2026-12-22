import React, { Suspense, lazy, useState, useCallback, useEffect, useRef } from 'react';
import { ResumeData, CustomizationSettings, CoverLetterData, initialResumeData, initialCustomizationSettings, initialCoverLetterData, syncResumeToLetter } from './types';
import { updateMetaTags, SEO_CONFIGS } from './utils/seoUtils';
import ResumeBuilder from './components/ResumeBuilder';
import LandingPage from './components/LandingPage';
import ArtifactSelector from './components/ArtifactSelector';
import CoverLetterBuilder from './components/coverLetter/CoverLetterBuilder';
import ResumeBuilderPage from './components/ResumeBuilderPage';
import CoverLetterBuilderPage from './components/CoverLetterBuilderPage';
import Footer from './components/layout/Footer';
import PrivacyPolicy from './components/legal/PrivacyPolicy';
import TermsAndConditions from './components/legal/TermsAndConditions';
import ContactPage from './components/legal/ContactPage';
import { useJobMatchSession } from './hooks/useJobMatchSession';
import type { GuidedStepKey } from './hooks/useGuidedSteps';
import { blankResumeData, isSampleResume } from './utils/guided/blankResume';

// Lazy so the matching engine and skill lists load only on this page.
const MatchJobPage = lazy(() => import('./components/jobMatch/MatchJobPage'));
// Lazy so the guided builder stays out of the main bundle.
const GuidedBuilder = lazy(() => import('./components/guided/GuidedBuilder'));

type AppView = 'landing' | 'resumeBuilderPage' | 'resumeBuilderTool' | 'resumeGuidedTool' | 'coverLetterBuilderPage' | 'coverLetterBuilderTool' | 'matchJob' | 'privacy' | 'terms' | 'contact';

const App: React.FC = () => {
  const [resumeData, setResumeData] = useState<ResumeData>(initialResumeData);
  const [coverLetterData, setCoverLetterData] = useState<CoverLetterData>(() => ({
    ...initialCoverLetterData,
    ...syncResumeToLetter(initialResumeData)
  }));
  const [customization, setCustomization] = useState<CustomizationSettings>(initialCustomizationSettings);
  // Cover-letter typography/colour choices. Lifted here (rather than kept local
  // to CoverLetterBuilder) so they survive a viewport-driven remount of the
  // builder shell and a round-trip to the resume builder.
  const [coverLetterCustomization, setCoverLetterCustomization] = useState<CustomizationSettings>(initialCustomizationSettings);
  const [currentView, setCurrentView] = useState<AppView>('landing');
  const jobMatch = useJobMatchSession(resumeData);
  const { forgetAddedSkills } = jobMatch;
  const [guidedStart, setGuidedStart] = useState<GuidedStepKey>('about');

  // The route handlers below live in an effect that runs once, so they read the
  // latest resume and the latest import function through refs, never through a
  // stale closure. (A stale "sample" here would wipe a visitor's own data when
  // they use the browser's Forward button.)
  const resumeRef = useRef(resumeData);
  resumeRef.current = resumeData;
  const importRef = useRef<(data: ResumeData) => void>(() => {});

  // Entering the guided flow: the untouched sample is replaced by a blank resume;
  // anything the visitor has uploaded or written is kept.
  const enterGuided = () => {
    if (isSampleResume(resumeRef.current)) {
      importRef.current(blankResumeData());
    } else {
      setResumeData(prev => ({ ...prev, resumeMode: 'simple' }));
    }
    setCustomization(prev => ({ ...prev, template: 'Professional' }));
  };

  // Handle browser navigation and initial route
  useEffect(() => {
    const handleRouteChange = () => {
      const path = window.location.pathname;
      if (path === '/privacy-policy') {
        setCurrentView('privacy');
      } else if (path === '/terms-and-conditions') {
        setCurrentView('terms');
      } else if (path === '/contact') {
        setCurrentView('contact');
      } else if (path === '/resume-builder/build') {
        // Default to simple if accessed directly without state, or preserve existing
        setCurrentView('resumeBuilderTool');
      } else if (path === '/build-resume/guided') {
        // Guided Simple Mode
        enterGuided();
        setCurrentView('resumeGuidedTool');
      } else if (path === '/build-resume') {
        // Simple Mode
        setResumeData(prev => ({ ...prev, resumeMode: 'simple' }));
        setCustomization(prev => ({ ...prev, template: 'Professional' }));
        setCurrentView('resumeBuilderTool');
      } else if (path === '/build-custom-resume') {
        // Custom Mode
        setResumeData(prev => ({ ...prev, resumeMode: 'custom' }));
        setCurrentView('resumeBuilderTool');
      } else if (path === '/resume-builder') {
        setCurrentView('resumeBuilderPage');
      } else if (path === '/cover-letter-builder/build') {
        setCurrentView('coverLetterBuilderTool');
      } else if (path === '/cover-letter-builder') {
        setCurrentView('coverLetterBuilderPage');
      } else if (path === '/match-to-a-job') {
        setCurrentView('matchJob');
      } else {
        setCurrentView('landing');
      }
    };

    // Check initial route
    handleRouteChange();

    // Listen for popstate (back/forward buttons)
    window.addEventListener('popstate', handleRouteChange);
    return () => window.removeEventListener('popstate', handleRouteChange);
  }, []);

  // Update meta tags when view changes
  useEffect(() => {
    switch (currentView) {
      case 'resumeBuilderPage':
        updateMetaTags(SEO_CONFIGS.resumeBuilder);
        break;
      case 'coverLetterBuilderPage':
        updateMetaTags(SEO_CONFIGS.coverLetterBuilder);
        break;
      case 'matchJob':
        updateMetaTags(SEO_CONFIGS.matchJob);
        break;
      case 'resumeGuidedTool':
        updateMetaTags(SEO_CONFIGS.guidedBuilder);
        break;
      case 'privacy':
        updateMetaTags(SEO_CONFIGS.privacy);
        break;
      case 'terms':
        updateMetaTags(SEO_CONFIGS.terms);
        break;
      case 'contact':
        updateMetaTags(SEO_CONFIGS.contact);
        break;
      default:
        updateMetaTags(SEO_CONFIGS.home);
    }
  }, [currentView]);

  // Handle link clicks
  useEffect(() => {
    const handleLinkClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const link = target.closest('a');

      if (link && link.href) {
        const url = new URL(link.href);
        if (url.origin === window.location.origin) {
          e.preventDefault();
          window.history.pushState({}, '', url.pathname);

          if (url.pathname === '/privacy-policy') {
            setCurrentView('privacy');
          } else if (url.pathname === '/terms-and-conditions') {
            setCurrentView('terms');
          } else if (url.pathname === '/contact') {
            setCurrentView('contact');
          } else if (url.pathname === '/build-resume/guided') {
            enterGuided();
            setCurrentView('resumeGuidedTool');
          } else if (url.pathname === '/build-resume') {
            setResumeData(prev => ({ ...prev, resumeMode: 'simple' }));
            setCustomization(prev => ({ ...prev, template: 'Professional' }));
            setCurrentView('resumeBuilderTool');
          } else if (url.pathname === '/build-custom-resume') {
            setResumeData(prev => ({ ...prev, resumeMode: 'custom' }));
            setCurrentView('resumeBuilderTool');
          } else if (url.pathname === '/resume-builder/build') {
            setCurrentView('resumeBuilderTool');
          } else if (url.pathname === '/resume-builder') {
            setCurrentView('resumeBuilderPage');
          } else if (url.pathname === '/cover-letter-builder/build') {
            setCurrentView('coverLetterBuilderTool');
          } else if (url.pathname === '/cover-letter-builder') {
            setCurrentView('coverLetterBuilderPage');
          } else if (url.pathname === '/match-to-a-job') {
            setCurrentView('matchJob');
          } else {
            setCurrentView('landing');
          }
          window.scrollTo(0, 0);
        }
      }
    };

    document.addEventListener('click', handleLinkClick);
    return () => document.removeEventListener('click', handleLinkClick);
  }, []);

  const handleResumeChange = useCallback((newResumeData: ResumeData) => {
    setResumeData(newResumeData);
    // Sync shared fields to cover letter
    setCoverLetterData(prev => ({
      ...prev,
      ...syncResumeToLetter(newResumeData)
    }));
  }, []);

  // A different resume arriving, as opposed to an edit. Skill group ids repeat
  // between resumes, so the record of added skills must not carry over.
  const handleResumeImport = useCallback((importedData: ResumeData) => {
    forgetAddedSkills();
    handleResumeChange(importedData);
  }, [forgetAddedSkills, handleResumeChange]);

  const handleCoverLetterChange = useCallback((newCoverLetterData: CoverLetterData) => {
    setCoverLetterData(newCoverLetterData);
    // Sync shared fields back to resume
    setResumeData(prev => ({
      ...prev,
      basics: {
        ...prev.basics,
        name: newCoverLetterData.senderName,
        location: newCoverLetterData.senderAddress,
        phone: newCoverLetterData.senderPhone,
        email: newCoverLetterData.senderEmail,
      }
    }));
  }, []);

  const handleCustomizationChange = useCallback((newCustomization: CustomizationSettings) => {
    setCustomization(newCustomization);
  }, []);

  // Imported resume data, from ImportResumeModal on the resume-builder page.
  // Order matters: the data is set BEFORE navigating. The route handlers use
  // functional updates (prev => ...), so they compose correctly on top of this
  // in the same batch; doing it the other way round would clobber resumeMode.
  // The resume is already filled in, so the guided flow opens on its last step.
  const handleImportResume = useCallback((importedData: ResumeData) => {
    handleResumeImport({ ...importedData, resumeMode: 'simple' });
    setCustomization(prev => ({ ...prev, template: 'Professional' }));
    setGuidedStart('finish');
    window.history.pushState({}, '', '/build-resume/guided');
    setCurrentView('resumeGuidedTool');
  }, [handleResumeImport]);
  importRef.current = handleResumeImport;

  // The Simple Resume card: the guided flow, starting at the first step.
  const startGuided = () => {
    setGuidedStart('about');
    enterGuided();
    window.history.pushState({}, '', '/build-resume/guided');
    setCurrentView('resumeGuidedTool');
    window.scrollTo(0, 0);
  };

  // An upload on the match page: the same as above, but the visitor stays put.
  const handleMatchPageImport = useCallback((importedData: ResumeData) => {
    handleResumeImport({ ...importedData, resumeMode: 'simple' });
    setCustomization(prev => ({ ...prev, template: 'Professional' }));
  }, [handleResumeImport]);

  const handleStartBuilding = () => {
    setCurrentView('selector');
  };

  const handleSelectResume = () => {
    setCurrentView('resume');
  };

  const handleSelectCoverLetter = () => {
    setCurrentView('coverLetter');
  };

  const handleGoToResume = () => {
    setCurrentView('resume');
  };

  const handleBackToLanding = () => {
    window.history.pushState({}, '', '/');
    setCurrentView('landing');
  };

  // Legal pages navigation
  if (currentView === 'privacy') {
    return (
      <div className="flex flex-col min-h-screen">
        <PrivacyPolicy onBack={handleBackToLanding} />
        <Footer />
      </div>
    );
  }

  if (currentView === 'terms') {
    return (
      <div className="flex flex-col min-h-screen">
        <TermsAndConditions onBack={handleBackToLanding} />
        <Footer />
      </div>
    );
  }

  if (currentView === 'contact') {
    return (
      <div className="flex flex-col min-h-screen">
        <ContactPage onBack={handleBackToLanding} />
        <Footer />
      </div>
    );
  }

  if (currentView === 'landing') {
    return (
      <div className="flex flex-col min-h-screen">
        <LandingPage
          onSelectResume={() => {
            window.history.pushState({}, '', '/resume-builder');
            setCurrentView('resumeBuilderPage');
          }}
          onSelectCoverLetter={() => {
            window.history.pushState({}, '', '/cover-letter-builder');
            setCurrentView('coverLetterBuilderPage');
          }}
        />
        <Footer />
      </div>
    );
  }

  if (currentView === 'matchJob') {
    return (
      <div className="flex flex-col min-h-screen">
        <Suspense fallback={<div className="flex-grow flex items-center justify-center bg-gray-100 dark:bg-gray-900 text-gray-600 dark:text-gray-300" role="status">Loading…</div>}>
          <MatchJobPage
            resumeData={resumeData}
            onResumeChange={handleResumeChange}
            onResumeImport={handleMatchPageImport}
            session={jobMatch}
            onBack={handleBackToLanding}
            onOpenBuilder={() => {
              window.history.pushState({}, '', '/resume-builder/build');
              setCurrentView('resumeBuilderTool');
              window.scrollTo(0, 0);
            }}
          />
        </Suspense>
        <Footer />
      </div>
    );
  }

  if (currentView === 'resumeBuilderPage') {
    return (
      <div className="flex flex-col min-h-screen">
        <ResumeBuilderPage
          currentResume={resumeData}
          onImportResume={handleImportResume}
          onBuildSimple={startGuided}
          onBuildCustom={() => {
            setResumeData(prev => ({ ...prev, resumeMode: 'custom' }));
            window.history.pushState({}, '', '/build-custom-resume');
            setCurrentView('resumeBuilderTool');
          }}
          onBack={handleBackToLanding}
        />
        <Footer />
      </div>
    );
  }

  if (currentView === 'coverLetterBuilderPage') {
    return (
      <div className="flex flex-col min-h-screen">
        <CoverLetterBuilderPage
          onStart={() => {
            window.history.pushState({}, '', '/cover-letter-builder/build');
            setCurrentView('coverLetterBuilderTool');
          }}
          onBack={handleBackToLanding}
        />
        <Footer />
      </div>
    );
  }

  // Guided resume builder view
  if (currentView === 'resumeGuidedTool') {
    return (
      <div className="flex flex-col min-h-screen">
        <Suspense fallback={<div className="flex-grow flex items-center justify-center bg-gray-100 dark:bg-gray-900 text-gray-600 dark:text-gray-300" role="status">Loading…</div>}>
          <GuidedBuilder
            resumeData={resumeData}
            customization={customization}
            onResumeChange={handleResumeChange}
            onResumeImport={handleResumeImport}
            initialStep={guidedStart}
            onBack={() => {
              window.history.pushState({}, '', '/resume-builder');
              setCurrentView('resumeBuilderPage');
              window.scrollTo(0, 0);
            }}
            onOpenEditor={() => {
              setResumeData(prev => ({ ...prev, resumeMode: 'simple' }));
              window.history.pushState({}, '', '/build-resume');
              setCurrentView('resumeBuilderTool');
              window.scrollTo(0, 0);
            }}
            onMatchJob={() => {
              window.history.pushState({}, '', '/match-to-a-job');
              setCurrentView('matchJob');
              window.scrollTo(0, 0);
            }}
            onBuildCoverLetter={() => {
              window.history.pushState({}, '', '/cover-letter-builder/build');
              setCurrentView('coverLetterBuilderTool');
              window.scrollTo(0, 0);
            }}
          />
        </Suspense>
        <Footer />
      </div>
    );
  }

  // Resume builder tool view
  if (currentView === 'resumeBuilderTool') {
    return (
      <ResumeBuilder
        resumeData={resumeData}
        customization={customization}
        onResumeChange={handleResumeChange}
        onResumeImport={handleResumeImport}
        jobMatch={jobMatch}
        onCustomizationChange={handleCustomizationChange}
        onBack={() => {
          window.history.pushState({}, '', '/resume-builder');
          setCurrentView('resumeBuilderPage');
        }}
        onBuildCoverLetter={() => {
          window.history.pushState({}, '', '/cover-letter-builder/build');
          setCurrentView('coverLetterBuilderTool');
        }}
      />
    );
  }

  // Cover letter builder tool view
  if (currentView === 'coverLetterBuilderTool') {
    return (
      <CoverLetterBuilder
        coverLetterData={coverLetterData}
        onUpdate={handleCoverLetterChange}
        resumeData={resumeData}
        onResumeChange={handleResumeImport}
        customization={coverLetterCustomization}
        onCustomizationChange={setCoverLetterCustomization}
        onBack={() => {
          window.history.pushState({}, '', '/cover-letter-builder');
          setCurrentView('coverLetterBuilderPage');
        }}
        onGoToResume={() => {
          window.history.pushState({}, '', '/resume-builder/build');
          setCurrentView('resumeBuilderTool');
        }}
      />
    );
  }
};

export default App;