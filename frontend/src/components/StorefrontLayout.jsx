import { Outlet } from "react-router-dom";
import Navbar from "./Navbar.jsx";
import Footer from "./Footer.jsx";

const StorefrontLayout = () => {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] dark:bg-[#0B110E] text-[#1F2421] dark:text-[#F4F1EA] transition-colors">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
};

export default StorefrontLayout;
