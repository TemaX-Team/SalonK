import { Outlet } from 'react-router-dom';
import { NavBar } from '@/shared/components/top&bottom/Navbar';

export default function App() {
  return (
    <>
      <NavBar />
      <Outlet />

    </>
  );
}