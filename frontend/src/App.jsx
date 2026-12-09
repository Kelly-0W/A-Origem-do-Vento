import { Routes, Route } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout.jsx'
import RotaProtegida from './components/RotaProtegida.jsx'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Personagens from './pages/Personagens.jsx'
import PersonagemDetalhe from './pages/PersonagemDetalhe.jsx'
import CharacterWizard from './pages/CharacterWizard.jsx'
import Campanhas from './pages/Campanhas.jsx'
import CampanhaDetalhe from './pages/CampanhaDetalhe.jsx'
import Combate from './pages/Combate.jsx'
import Biblioteca from './pages/Biblioteca.jsx'
import Configuracoes from './pages/Configuracoes.jsx'
import Homebrew from './pages/Homebrew.jsx'
import CompendioTeste from './pages/CompendioTeste.jsx'
import TesteV2Layout from './components/layout/TesteV2Layout.jsx'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      {/* Versão paralela: mesmas páginas, dados e regras, com nova navegação. */}
      <Route path="/teste-v2" element={<RotaProtegida><TesteV2Layout /></RotaProtegida>}>
        <Route index element={<Dashboard />} />
        <Route path="personagens" element={<Personagens />} />
        <Route path="personagens/novo" element={<CharacterWizard />} />
        <Route path="personagens/:id" element={<PersonagemDetalhe />} />
        <Route path="campanhas" element={<Campanhas />} />
        <Route path="campanhas/:id" element={<CampanhaDetalhe />} />
        <Route path="combate" element={<Combate />} />
        <Route path="biblioteca" element={<CompendioTeste />} />
        <Route path="homebrew" element={<Homebrew />} />
        <Route path="configuracoes" element={<Configuracoes />} />
      </Route>

      <Route element={<RotaProtegida><AppLayout /></RotaProtegida>}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/personagens" element={<Personagens />} />
        <Route path="/personagens/novo" element={<CharacterWizard />} />
        <Route path="/personagens/:id" element={<PersonagemDetalhe />} />
        <Route path="/campanhas" element={<Campanhas />} />
        <Route path="/campanhas/:id" element={<CampanhaDetalhe />} />
        <Route path="/combate" element={<Combate />} />
        <Route path="/biblioteca" element={<Biblioteca />} />
        <Route path="/homebrew" element={<Homebrew />} />
        <Route path="/configuracoes" element={<Configuracoes />} />
      </Route>
    </Routes>
  )
}
