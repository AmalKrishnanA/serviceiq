import { useAuth } from '../context/AuthContext'
import { Link, useNavigate } from 'react-router-dom'

export default function Layout({ children }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col">
      <header className="bg-slate-800 border-b border-slate-700 px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <Link to="/dashboard" className="text-xl font-bold text-teal-400 tracking-tight">
          ServiceIQ
        </Link>
        {user && (
          <div className="flex items-center gap-3">
            <span className="text-slate-400 text-sm hidden sm:block">{user.name || user.email}</span>
            <button
              onClick={logout}
              className="text-sm text-slate-400 hover:text-white transition-colors px-3 py-1.5 rounded-md hover:bg-slate-700"
            >
              Sign out
            </button>
          </div>
        )}
      </header>
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-6">
        {children}
      </main>
    </div>
  )
}
