import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { authFetch } from "@/lib/auth-fetch";
import { Building2, LogIn, UserPlus, ArrowRight, AlertCircle, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

type Tab = "login" | "register";
type LoginStep = "company" | "credentials";

export default function AuthPage() {
  const [tab, setTab] = useState<Tab>("login");
  const [, setLocation] = useLocation();
  const { login, register } = useAuth();

  // Login state
  const [step, setStep] = useState<LoginStep>("company");
  const [companyCode, setCompanyCode] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);

  // Register state
  const [regCompanyName, setRegCompanyName] = useState("");
  const [regCompanyCode, setRegCompanyCode] = useState("");
  const [regAdminName, setRegAdminName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regShowPass, setRegShowPass] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: look up company
  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await authFetch("/api/auth/lookup-company", {
        method: "POST",
        body: JSON.stringify({ code: companyCode }),
      });
      setCompanyName(data.name);
      setStep("credentials");
    } catch (err: any) {
      setError(err.message || "Empresa no encontrada");
    } finally {
      setLoading(false);
    }
  }

  // Step 2: login
  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(companyCode, email, password);
      setLocation("/");
    } catch (err: any) {
      setError(err.message || "Credenciales inválidas");
    } finally {
      setLoading(false);
    }
  }

  // Register
  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await register({
        companyName: regCompanyName,
        companyCode: regCompanyCode,
        adminName: regAdminName,
        adminEmail: regEmail,
        adminPassword: regPassword,
      });
      setLocation("/");
    } catch (err: any) {
      setError(err.message || "Error al registrar");
    } finally {
      setLoading(false);
    }
  }

  function switchTab(t: Tab) {
    setTab(t);
    setError(null);
    setStep("company");
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-orange-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo/Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-orange-500 mb-4 shadow-lg">
            <svg className="w-9 h-9 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-gray-900">QuadTours</h1>
          <p className="text-gray-500 mt-1">Sistema de Gestión de Tours</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
          {/* Tabs */}
          <div className="flex border-b border-gray-100">
            {(["login", "register"] as Tab[]).map(t => (
              <button
                key={t}
                onClick={() => switchTab(t)}
                className={cn(
                  "flex-1 py-4 text-sm font-semibold transition-colors",
                  tab === t
                    ? "text-orange-600 border-b-2 border-orange-500 bg-orange-50/50"
                    : "text-gray-500 hover:text-gray-700"
                )}
              >
                {t === "login" ? (
                  <span className="inline-flex items-center gap-2"><LogIn className="w-4 h-4" />Iniciar Sesión</span>
                ) : (
                  <span className="inline-flex items-center gap-2"><UserPlus className="w-4 h-4" />Registrar Empresa</span>
                )}
              </button>
            ))}
          </div>

          <div className="p-6">
            {/* Error */}
            {error && (
              <div className="mb-4 flex items-center gap-3 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {error}
              </div>
            )}

            {tab === "login" && (
              <>
                {step === "company" ? (
                  <form onSubmit={handleLookup} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">Código de empresa</label>
                      <div className="relative">
                        <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                          type="text"
                          value={companyCode}
                          onChange={e => setCompanyCode(e.target.value.toUpperCase())}
                          placeholder="Ej: MIEMPRESA"
                          required
                          className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent uppercase tracking-widest font-mono"
                        />
                      </div>
                      <p className="mt-1.5 text-xs text-gray-400">Ingresa el código que te proporcionó tu empresa</p>
                    </div>
                    <button
                      type="submit"
                      disabled={loading || !companyCode.trim()}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors"
                    >
                      {loading ? "Buscando..." : <><span>Continuar</span><ArrowRight className="w-4 h-4" /></>}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleLogin} className="space-y-4">
                    {/* Company badge */}
                    <div className="flex items-center gap-3 p-3 bg-orange-50 rounded-lg border border-orange-100">
                      <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                        {companyName.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-gray-900 truncate">{companyName}</div>
                        <div className="text-xs text-orange-600 font-mono">{companyCode}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => { setStep("company"); setError(null); }}
                        className="text-xs text-gray-400 hover:text-gray-600"
                      >
                        Cambiar
                      </button>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">Correo electrónico</label>
                      <input
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder="tu@correo.com"
                        required
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1.5">Contraseña</label>
                      <div className="relative">
                        <input
                          type={showPass ? "text" : "password"}
                          value={password}
                          onChange={e => setPassword(e.target.value)}
                          placeholder="••••••••"
                          required
                          className="w-full px-3 py-2.5 pr-10 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent"
                        />
                        <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                          {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors"
                    >
                      {loading ? "Iniciando sesión..." : <><LogIn className="w-4 h-4" /><span>Iniciar sesión</span></>}
                    </button>
                  </form>
                )}
              </>
            )}

            {tab === "register" && (
              <form onSubmit={handleRegister} className="space-y-4">
                <div className="p-3 bg-blue-50 rounded-lg border border-blue-100 text-xs text-blue-700">
                  <strong>Prueba gratuita de 15 días.</strong> No se requiere tarjeta de crédito. Comienza a gestionar tus tours hoy mismo.
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Nombre de la empresa</label>
                    <input
                      type="text"
                      value={regCompanyName}
                      onChange={e => setRegCompanyName(e.target.value)}
                      placeholder="Mi Empresa de Tours"
                      required
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Código de empresa</label>
                    <input
                      type="text"
                      value={regCompanyCode}
                      onChange={e => setRegCompanyCode(e.target.value.toUpperCase().replace(/\s+/g, ""))}
                      placeholder="MIEMPRESA"
                      required
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent uppercase tracking-widest font-mono"
                    />
                    <p className="mt-1 text-xs text-gray-400">Código único que usarán tus empleados para iniciar sesión</p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Tu nombre</label>
                    <input
                      type="text"
                      value={regAdminName}
                      onChange={e => setRegAdminName(e.target.value)}
                      placeholder="Juan Pérez"
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Correo electrónico</label>
                    <input
                      type="email"
                      value={regEmail}
                      onChange={e => setRegEmail(e.target.value)}
                      placeholder="admin@empresa.com"
                      required
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1.5">Contraseña (mínimo 6 caracteres)</label>
                    <div className="relative">
                      <input
                        type={regShowPass ? "text" : "password"}
                        value={regPassword}
                        onChange={e => setRegPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        minLength={6}
                        className="w-full px-3 py-2.5 pr-10 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent"
                      />
                      <button type="button" onClick={() => setRegShowPass(!regShowPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        {regShowPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors"
                >
                  {loading ? "Creando cuenta..." : <><UserPlus className="w-4 h-4" /><span>Crear cuenta gratuita</span></>}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
