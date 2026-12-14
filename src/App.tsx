import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider, RequireAuth } from './auth/AuthProvider'
import Layout from './components/Layout'
import EmBreve from './pages/EmBreve'
import Hoje from './pages/Hoje'
import Login from './pages/Login'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            element={
              <RequireAuth>
                <Layout />
              </RequireAuth>
            }
          >
            <Route index element={<Hoje />} />
            <Route path="treino" element={<EmBreve titulo="Treino" etapa="Etapa 2" />} />
            <Route path="dieta" element={<EmBreve titulo="Dieta" etapa="Etapa 5" />} />
            <Route path="progresso" element={<EmBreve titulo="Progresso" etapa="Etapa 6" />} />
            <Route path="casal" element={<EmBreve titulo="Casal" etapa="Etapa 9" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
