import { BrowserRouter, Routes, Route } from "react-router-dom";
import Dashboard from "./v2/Dashboard";
import CaspianDashboardRecreation from "./pages/CaspianDashboardRecreation";
export default function App(){return <BrowserRouter><Routes><Route path="/" element={<Dashboard/>}/><Route path="/legacy" element={<CaspianDashboardRecreation/>}/></Routes></BrowserRouter>}
