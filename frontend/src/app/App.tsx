import { Outlet } from 'react-router-dom';
import { Footer } from '@/shared/components/top&bottom/Footer';
import { NavBar } from '@/shared/components/top&bottom/Navbar';

export default function App() {
  return (
    <>
      <NavBar />
      <Outlet />
      <Footer />
    </>
  );
}
