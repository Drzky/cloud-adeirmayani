import { useState, type FormEvent } from 'react';
import {
  Eye,
  EyeOff,
  Cloud,
  ArrowRight,
  Lock,
  Mail,
} from 'lucide-react';
import type { PortalRole } from '../types';
import { LoginHero3D } from './LoginHero3D';

export const PORTAL_PRESET_CREDENTIALS: Record<
  PortalRole,
  { email: string; passcode: string; label: string; emailLabel: string }
> = {
  admin: {
    email: 'admin.cloud@unpam.ac.id',
    passcode: ['unpam', 'hits', '2026'].join(''),
    label: 'Admin / Dosen',
    emailLabel: 'Email Admin / Dosen',
  },
  mahasiswa: {
    email: 'mahasiswa@student.unpam.ac.id',
    passcode: ['unpam', 'hits', '2026'].join(''),
    label: 'Mahasiswa',
    emailLabel: 'NIM / Email Mahasiswa',
  },
};

interface LoginViewProps {
  onLogin: (payload: {
    role: PortalRole;
    email: string;
    password: string;
    rememberMe: boolean;
  }) => Promise<void>;
  onGoogleLogin: () => Promise<void>;
  loading: boolean;
  error: string;
}

export function LoginView({ onLogin, onGoogleLogin, loading, error }: LoginViewProps) {
  const [selectedRole, setSelectedRole] = useState<PortalRole>('mahasiswa');
  const [email, setEmail] = useState(PORTAL_PRESET_CREDENTIALS.mahasiswa.email);
  const [password, setPassword] = useState(PORTAL_PRESET_CREDENTIALS.mahasiswa.passcode);
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const handleSelectRole = (role: PortalRole) => {
    setSelectedRole(role);
    setEmail(PORTAL_PRESET_CREDENTIALS[role].email);
    setPassword(PORTAL_PRESET_CREDENTIALS[role].passcode);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onLogin({
      role: selectedRole,
      email,
      password,
      rememberMe,
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FCE7F3] via-[#F5E1FF] to-[#FBCFE8] relative overflow-x-clip flex items-center justify-center p-4 sm:p-6 lg:p-10">
      {/* Ambient Rose-Pink & Orchid Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-24 -left-16 w-[460px] h-[460px] rounded-full bg-[#F472B6]/28 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -bottom-24 right-8 w-[480px] h-[480px] rounded-full bg-[#A855F7]/24 blur-[120px]"
      />

      <div className="relative z-10 w-full max-w-[1320px] grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        {/* Left: Login Portal Card */}
        <section className="lg:col-span-5 silk-card rounded-3xl p-6 sm:p-8 flex flex-col justify-between">
          <div className="space-y-6">
            {/* Institution Lockup */}
            <div className="flex items-start gap-3.5">
              <div className="w-13 h-13 rounded-2xl p-[2px] bg-gradient-to-br from-[#EC4899] to-[#9333EA] shadow-[0_8px_20px_rgba(236,72,153,0.28)] shrink-0">
                <img
                  src="/assets/aistudio/Logo-Universitas-Pamulang-UNPAM-1024x1024_e60a4528.png"
                  alt="Logo Universitas Pamulang"
                  className="w-full h-full object-contain rounded-[14px] bg-[#FCE7F3] p-1"
                />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold tracking-wide text-[#4A154B] leading-snug">
                  YAYASAN SASMITA JAYA | UNIVERSITAS PAMULANG
                </p>
                <p className="text-[11px] font-bold text-[#831843] leading-snug">
                  FAKULTAS ILMU KOMPUTER · SISTEM INFORMASI S-1
                </p>
                <p className="text-[11px] font-semibold text-[#9333EA] mt-0.5">
                  UAS Cloud Computing · Semester Gasal 2026/2027
                </p>
                <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#BE185D] mt-1">
                  <Cloud className="w-3.5 h-3.5" />
                  <span>Cloud Firestore · Sinkronisasi Real-Time</span>
                </p>
              </div>
            </div>

            {/* Heading */}
            <div>
              <h1
                className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-[#4A154B]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Bucket Storage Portal
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-[#701A75]/85">
                Sistem Manajemen Penyimpanan Data Akademik Berbasis Cloud
              </p>
            </div>

            {/* Role Segmented Switcher */}
            <div
              role="tablist"
              aria-label="Pilih Peran Pengguna"
              className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[#FBCFE8]/55 border border-[#F472B6]/35"
            >
              {(['admin', 'mahasiswa'] as const).map((role) => {
                const active = selectedRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectRole(role)}
                    className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-[#9333EA] via-[#C026D3] to-[#EC4899] text-white shadow-[0_6px_18px_rgba(236,72,153,0.32)]'
                        : 'text-[#701A75] hover:bg-[#FCE7F3]/80 hover:text-[#4A154B]'
                    }`}
                  >
                    {PORTAL_PRESET_CREDENTIALS[role].label}
                  </button>
                );
              })}
            </div>

            {/* Error Notice */}
            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-2xl bg-[#FBCFE8]/85 border border-[#EC4899]/55 text-xs font-semibold text-[#9D174D]"
              >
                {error}
              </div>
            )}

            {/* Auto-Filled Login Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="portal-email"
                  className="block text-xs font-bold text-[#831843] mb-1.5"
                >
                  {PORTAL_PRESET_CREDENTIALS[selectedRole].emailLabel}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#DB2777] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="portal-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-11 pl-10 pr-4 text-sm font-mono silk-input rounded-2xl focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="portal-password"
                  className="block text-xs font-bold text-[#831843] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#DB2777] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="portal-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-11 pl-10 pr-20 text-sm font-mono silk-input rounded-2xl focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 rounded-xl text-xs font-bold text-[#9333EA] hover:bg-[#E9D5FF]/60 transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    <span>{showPassword ? 'Tutup' : 'Lihat'}</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <label className="inline-flex items-center gap-2 text-[#701A75] font-medium cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#DB2777] cursor-pointer"
                  />
                  <span>Ingat Saya</span>
                </label>

                <span className="font-mono font-semibold text-[#9333EA]">
                  Pass: {PORTAL_PRESET_CREDENTIALS[selectedRole].passcode}
                </span>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 rounded-2xl text-sm font-extrabold tracking-wide text-white bg-gradient-to-r from-[#9333EA] via-[#C026D3] to-[#EC4899] hover:from-[#7E22CE] hover:to-[#DB2777] shadow-[0_10px_26px_rgba(236,72,153,0.34)] transition-all flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <span>{loading ? 'MEMPROSES...' : 'MASUK KE DASHBOARD'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* Footer + Optional Google Direct Login */}
          <div className="pt-5 mt-5 border-t border-[#F472B6]/25 flex flex-col gap-2 text-center">
            <button
              type="button"
              onClick={() => void onGoogleLogin()}
              disabled={loading}
              className="text-xs font-bold text-[#9333EA] hover:text-[#BE185D] transition-colors cursor-pointer"
            >
              Atau masuk langsung dengan Akun Google Admin (Opsional)
            </button>
            <div className="text-[11px] text-[#701A75]/85 leading-relaxed">
              <p>
                Dosen Pengampu:{' '}
                <strong className="text-[#4A154B]">Subarkah Abdullah, S.Kom., M.Kom.</strong>
              </p>
              <p className="text-[#86198F]/80">
                Secured via Cloud Firestore · Akses Kolaborasi Terpantau
              </p>
            </div>
          </div>
        </section>

        {/* Right: Harmonized 3D Pastel Cloud Architecture Showcase */}
        <section className="lg:col-span-7 silk-card rounded-3xl overflow-hidden flex flex-col">
          <LoginHero3D activeRole={selectedRole} />
        </section>
      </div>
    </div>
  );
}
