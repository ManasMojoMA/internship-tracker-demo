/**
 * AuthOverlay.tsx
 * 
 * Glassmorphic Login/Register section that fades in after the
 * cinematic intro animation completes. Positioned over the final
 * frame of the sequence with backdrop blur and modern styling.
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { DEMO_MODE, DEMO_ROLES } from '../../config/app';

interface AuthOverlayProps {
  isVisible: boolean;
}

export default function AuthOverlay({ isVisible }: AuthOverlayProps) {
  const navigate = useNavigate();
  const { user, login } = useAuth();
  /** Which role button is mid-sign-in, so only that one shows a spinner. */
  const [demoLoading, setDemoLoading] = useState<string | null>(null);
  const [demoError, setDemoError] = useState('');

  const handleDemoLogin = async (roleKey: string) => {
    const role = DEMO_ROLES.find((r) => r.key === roleKey);
    if (!role) return;

    setDemoLoading(roleKey);
    setDemoError('');
    try {
      const res = await login({
        emailOrRollNo: role.email,
        password: role.password,
        rememberMe: false,
      });
      if (res.success) {
        navigate('/dashboard');
        return;
      }
      // Deliberately generic: the server distinguishes "no such user" from
      // "wrong password", which is free reconnaissance on a public login.
      setDemoError('Could not open that demo account. Try another role.');
    } catch {
      setDemoError('Could not open that demo account. Try another role.');
    } finally {
      setDemoLoading(null);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-30 flex items-center justify-center transition-all duration-1000 ease-out ${
        isVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Dark gradient overlay for readability */}
      <div
        className={`absolute inset-0 transition-opacity duration-1000 ${
          isVisible ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0.75) 100%)',
        }}
      />

      {/* Auth card with glassmorphism */}
      <div
        className={`relative z-10 w-[90vw] max-w-md transition-all duration-1000 ease-out ${
          isVisible ? 'translate-y-0 opacity-100 scale-100' : 'translate-y-8 opacity-0 scale-95'
        }`}
        style={{ transitionDelay: isVisible ? '300ms' : '0ms' }}
      >
        {/* Glow ring behind card */}
        <div className="absolute -inset-1 rounded-3xl opacity-30 blur-xl pointer-events-none"
          style={{ background: 'linear-gradient(135deg, rgba(178,27,28,0.4), transparent, rgba(178,27,28,0.2))' }}
        />

        <div
          className="relative rounded-2xl p-8 sm:p-10 border border-white/[0.1] shadow-2xl"
          style={{
            background: 'rgba(15, 15, 17, 0.85)',
            backdropFilter: 'blur(40px) saturate(1.5)',
            WebkitBackdropFilter: 'blur(40px) saturate(1.5)',
          }}
        >
          {/* Logo */}
          <div className="flex justify-center mb-6">
            <img
              src="/logo.svg"
              alt="Northbridge Institute"
              className="h-14 sm:h-16 w-auto object-contain"
              style={{ filter: 'brightness(1.15) drop-shadow(0 2px 8px rgba(0,0,0,0.3))' }}
            />
          </div>

          {/* Heading */}
          <h2 className="text-2xl sm:text-3xl font-extrabold text-center text-white mb-2 tracking-tight">
            Internship Portal
          </h2>
          <p className="text-center text-sm text-white/40 mb-8 font-medium">
            School of Management — Northbridge Institute
          </p>

          {/* CTA Buttons */}
          <div className="space-y-4">
            {!user ? (
              <>
                {/* The role buttons belong here, not only on /login. This panel
                    is the first thing a visitor reaches, and sending them to a
                    sign-in form for credentials they were never given is the
                    exact dead end the buttons exist to remove. */}
                {DEMO_MODE && DEMO_ROLES.length > 0 && (
                  <div className="space-y-2 pb-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/40 text-center">
                      Explore the demo — pick a role
                    </p>
                    {DEMO_ROLES.map((role) => (
                      <button
                        key={role.key}
                        type="button"
                        onClick={() => handleDemoLogin(role.key)}
                        disabled={demoLoading !== null}
                        className="w-full text-left px-4 py-3 rounded-xl cursor-pointer
                          transition-all duration-300 hover:scale-[1.01] active:scale-[0.99]
                          bg-white/[0.06] border border-white/[0.12] hover:bg-white/[0.1]
                          hover:border-white/[0.25] disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <span className="flex items-center justify-between gap-3">
                          <span className="min-w-0">
                            <span className="block text-sm font-bold text-white">{role.label}</span>
                            <span className="block text-[11px] text-white/50 leading-snug mt-0.5">
                              {role.blurb}
                            </span>
                          </span>
                          {demoLoading === role.key && (
                            <span className="shrink-0 h-3.5 w-3.5 rounded-full border-2 border-white/70 border-t-transparent animate-spin" />
                          )}
                        </span>
                      </button>
                    ))}
                    {demoError && (
                      <p className="text-[11px] text-red-300 text-center pt-1">{demoError}</p>
                    )}
                    <p className="text-[11px] text-white/40 text-center pt-1 leading-relaxed">
                      Invented data. Edit and delete freely — only account
                      management is switched off.
                    </p>
                  </div>
                )}

                {!DEMO_MODE && (
                  <button
                    onClick={() => navigate('/register')}
                    className="w-full py-4 rounded-xl font-bold text-white text-sm cursor-pointer
                      transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]
                      shadow-lg hover:shadow-xl"
                    style={{
                      background: 'linear-gradient(135deg, #B21B1C 0%, #E21C1D 100%)',
                      boxShadow: '0 4px 20px rgba(178,27,28,0.4)',
                    }}
                  >
                    Start Part I: Registration
                  </button>
                )}

                <button
                  onClick={() => navigate('/login')}
                  className="w-full py-4 rounded-xl font-bold text-white text-sm cursor-pointer
                    transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]
                    bg-white/[0.06] border border-white/[0.12] hover:bg-white/[0.1]
                    hover:border-white/[0.2]"
                >
                  Access Dashboard (Sign In)
                </button>
              </>
            ) : (
              <button
                onClick={() => navigate('/dashboard')}
                className="w-full py-4 rounded-xl font-bold text-white text-sm cursor-pointer
                  transition-all duration-300 hover:scale-[1.02] active:scale-[0.98]
                  shadow-lg hover:shadow-xl"
                style={{
                  background: 'linear-gradient(135deg, #B21B1C 0%, #E21C1D 100%)',
                  boxShadow: '0 4px 20px rgba(178,27,28,0.4)',
                }}
              >
                Go to Dashboard
              </button>
            )}
          </div>

          {/* Fine print */}
          <p className="text-[11px] text-white/25 text-center mt-6 leading-relaxed">
            Registration required to submit progress reports and secure faculty reviews.
          </p>
        </div>
      </div>
    </div>
  );
}
