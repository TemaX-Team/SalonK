import { Outlet } from 'react-router-dom';
import { Footer } from '@/shared/components/top&bottom/Footer';
import { NavBar } from '@/shared/components/top&bottom/Navbar';
import RegistrationHandler from '@/shared/components/Auth/RegistrationHandler';
export default function App() {
  return (
      <>
      <RegistrationHandler />
      <NavBar />
      <Outlet />
      <Footer />
    </>
  );
}
