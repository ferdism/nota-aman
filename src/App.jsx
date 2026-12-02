import { useEffect, useState } from "react";
import { Home, QrCode, ClipboardCheck, Store, FileText } from "lucide-react";
import { initSeedData } from "./utils/storage";

// Halaman Verifier (Ferdi)
import BerandaVerifier from "./pages/verifier/BerandaVerifier";
import ScanVerifikasi from "./pages/verifier/ScanVerifikasi";
import HasilVerifikasi from "./pages/verifier/HasilVerifikasi";
import DaftarToko from "./pages/verifier/DaftarToko";
import Laporan from "./pages/verifier/Laporan";

// Halaman Admin (Ferdi + Direktori Praya)
import DashboardAdmin from "./pages/admin/DashboardAdmin";
import DirektoriKunci from "./pages/admin/DirektoriKunci";
import KunciDicabut from "./pages/admin/KunciDicabut";
import AuditLog from "./pages/admin/AuditLog";
import UjiKeamanan from "./pages/admin/UjiKeamanan";
// Halaman Toko (Praya)
import { PlusCircle, History, KeyRound, User } from "lucide-react";
import BerandaToko from "./pages/toko/BerandaToko";
import BuatNota from "./pages/toko/BuatNota";
import RiwayatNota from "./pages/toko/RiwayatNota";
import KunciSaya from "./pages/toko/KunciSaya";
import ProfilToko from "./pages/toko/ProfilToko";

function App() {
  const [ready, setReady] = useState(false);
  const [role, setRole] = useState("admin"); // 'verifier' | 'admin' | 'toko'
  const [verifierTab, setVerifierTab] = useState("scan");
  const [adminTab, setAdminTab] = useState("uji");
  const [tokoTab, setTokoTab] = useState("buat");
  const tokoNav = [
    { id: "beranda", label: "Beranda", icon: Home },
    { id: "buat", label: "Buat Nota", icon: PlusCircle },
    { id: "riwayat", label: "Riwayat", icon: History },
    { id: "kunci", label: "Kunci", icon: KeyRound },
    { id: "profil", label: "Profil", icon: User },
  ];

  useEffect(() => {
    initSeedData().then(() => setReady(true));
  }, []);

  if (!ready) {
    return (
      <div className="p-6 text-sm text-gray-500">
        Menyiapkan sistem kriptografi...
      </div>
    );
  }

  const verifierNav = [
    { id: "beranda", label: "Beranda", icon: Home },
    { id: "scan", label: "Scan", icon: QrCode },
    { id: "hasil", label: "Hasil", icon: ClipboardCheck },
    { id: "toko", label: "Toko", icon: Store },
    { id: "laporan", label: "Laporan", icon: FileText },
  ];

  const adminNav = [
    { id: "dashboard", label: "Dashboard" },
    { id: "direktori", label: "Direktori Kunci" },
    { id: "cabut", label: "Kunci Dicabut" },
    { id: "audit", label: "Audit Log" },
    { id: "uji", label: "Pengujian Keamanan" },
  ];

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      {/* Bar Pengalih Peran (Demo & Pengujian Lintas Peran) */}
      <div className="border-b border-gray-200 bg-white px-4 py-2 print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <span className="text-xs font-bold tracking-tight text-gray-900">
            Nota Aman
          </span>
          <div className="flex gap-1 rounded-lg bg-gray-100 p-1 text-xs">
            {[
              { id: "verifier", label: "Verifier" },
              { id: "admin", label: "Admin" },
              { id: "toko", label: "Toko" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRole(item.id)}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  role === item.id
                    ? "bg-slate-900 text-white"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* TAMPILAN 1: VERIFIER (MOBILE-FIRST) */}
      {role === "verifier" && (
        <div className="mx-auto flex min-h-[calc(100vh-45px)] max-w-md flex-col border-x border-gray-200 bg-gray-50">
          <main className="flex-1 p-4 pb-24">
            {verifierTab === "beranda" && (
              <BerandaVerifier onNavigate={setVerifierTab} />
            )}
            {verifierTab === "scan" && <ScanVerifikasi />}
            {verifierTab === "hasil" && <HasilVerifikasi />}
            {verifierTab === "toko" && <DaftarToko />}
            {verifierTab === "laporan" && <Laporan />}
          </main>

          <nav className="fixed bottom-0 left-1/2 z-10 grid w-full max-w-md -translate-x-1/2 grid-cols-5 border-t border-gray-200 bg-white print:hidden">
            {verifierNav.map((item) => {
              const Icon = item.icon;
              const active = verifierTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setVerifierTab(item.id)}
                  className={`flex flex-col items-center justify-center py-2.5 text-[11px] ${
                    active
                      ? "border-t-2 border-slate-900 font-bold text-slate-900"
                      : "text-gray-500"
                  }`}
                >
                  <Icon className="mb-0.5 h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* TAMPILAN 2: ADMIN (DESKTOP SIDEBAR) */}
      {role === "admin" && (
        <div className="mx-auto flex min-h-[calc(100vh-45px)] max-w-6xl flex-col md:flex-row">
          <aside className="w-full border-b border-gray-200 bg-gray-100/70 p-4 md:w-56 md:border-r md:border-b-0 print:hidden">
            <p className="px-3 pb-3 text-sm font-bold text-gray-900">
              Nota Aman · Admin
            </p>
            <nav className="flex gap-1 overflow-x-auto md:flex-col">
              {adminNav.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAdminTab(item.id)}
                  className={`shrink-0 rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                    adminTab === item.id
                      ? "border border-gray-200 bg-white font-bold text-gray-900 shadow-2xs"
                      : "text-gray-600 hover:bg-white/60 hover:text-gray-900"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </aside>

          <main className="flex-1 p-6">
            {adminTab === "dashboard" && (
              <DashboardAdmin onNavigate={setAdminTab} />
            )}
            {adminTab === "direktori" && <DirektoriKunci />}
            {adminTab === "cabut" && <KunciDicabut />}
            {adminTab === "audit" && <AuditLog />}
            {adminTab === "uji" && <UjiKeamanan />}
          </main>
        </div>
      )}

      {/* TAMPILAN 3: TOKO (PLACEHOLDER PRAYA) */}
      {/* TAMPILAN 3: TOKO (MOBILE-FIRST — BAGIAN PRAYA) */}
      {role === "toko" && (
        <div className="mx-auto flex min-h-[calc(100vh-45px)] max-w-md flex-col border-x border-gray-200 bg-gray-50">
          <main className="flex-1 p-4 pb-24">
            {tokoTab === "beranda" && <BerandaToko onNavigate={setTokoTab} />}
            {tokoTab === "buat" && <BuatNota />}
            {tokoTab === "riwayat" && <RiwayatNota />}
            {tokoTab === "kunci" && <KunciSaya />}
            {tokoTab === "profil" && <ProfilToko />}
          </main>

          <nav className="fixed bottom-0 left-1/2 z-10 grid w-full max-w-md -translate-x-1/2 grid-cols-5 border-t border-gray-200 bg-white print:hidden">
            {tokoNav.map((item) => {
              const Icon = item.icon;
              const active = tokoTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTokoTab(item.id)}
                  className={`flex flex-col items-center justify-center py-2.5 text-[11px] ${
                    active
                      ? "border-t-2 border-slate-900 font-bold text-slate-900"
                      : "text-gray-500"
                  }`}
                >
                  <Icon className="mb-0.5 h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      )}
    </div>
  );
}

export default App;
