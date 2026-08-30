import { BrowserRouter, Routes, Route } from "react-router-dom";
import CaspianDashboardRecreation from "./pages/CaspianDashboardRecreation";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<CaspianDashboardRecreation />} />
      </Routes>
    </BrowserRouter>
  );
}
