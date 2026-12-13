import { BrowserRouter, Routes, Route } from "react-router-dom";
import Landing from "./v2/Landing";
import Dashboard from "./v2/Dashboard";
import CaspianDashboardRecreation from "./pages/CaspianDashboardRecreation";
export default function App(){return <BrowserRouter><Routes><Route path="/" element={<Landing/>}/><Route path="/dashboard" element={<Dashboard/>}/><Route path="/legacy" element={<CaspianDashboardRecreation/>}/></Routes></BrowserRouter>}
