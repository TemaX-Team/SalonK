import { Outlet } from 'react-router-dom';
import { NavBar } from '@/shared/components/top&bottom/Navbar';
import RegistrationHandler from '@/shared/components/Auth/RegistrationHandler';
export default function App() {
  return (
      <>
      <RegistrationHandler />
      <NavBar />
      <Outlet />

    </>
  );
}