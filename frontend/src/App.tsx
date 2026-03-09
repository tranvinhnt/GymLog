import { Routes, Route } from 'react-router-dom';
import Navigation from './components/Navigation';
import Today from './pages/Today';
import History from './pages/History';

export default function App() {
  return (
    <div className="min-h-screen pb-20 pt-4 px-4 max-w-lg mx-auto relative">
      <Routes>
        <Route path="/" element={<Today />} />
        <Route path="/history" element={<History />} />
      </Routes>
      <Navigation />
    </div>
  );
}
