import { NavLink } from 'react-router-dom';
import { Dumbbell, History } from 'lucide-react';

export default function Navigation() {
  return (
    <nav className="fixed bottom-0 w-full bg-gym-surface/90 backdrop-blur border-t border-gym-border z-50 px-6 py-3 pb-safe">
      <ul className="flex justify-around items-center max-w-md mx-auto">
        <li>
          <NavLink
            to="/"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 transition-colors duration-200 ${
                isActive ? 'text-gym-primary' : 'text-gym-textMuted hover:text-gym-text'
              }`
            }
          >
            <Dumbbell size={24} />
            <span className="text-xs font-semibold">Today</span>
          </NavLink>
        </li>
        <li>
          <NavLink
            to="/history"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 transition-colors duration-200 ${
                isActive ? 'text-gym-primary' : 'text-gym-textMuted hover:text-gym-text'
              }`
            }
          >
            <History size={24} />
            <span className="text-xs font-semibold">History</span>
          </NavLink>
        </li>
      </ul>
    </nav>
  );
}
