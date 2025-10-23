import Layout from "./Layout.jsx";

import ImportTimeneye from "./ImportTimeneye";

import Dashboard from "./Dashboard";

import VueBudgetGlobale from "./VueBudgetGlobale";

import PerformanceEmploye from "./PerformanceEmploye";

import AnalyseCapacite from "./AnalyseCapacite";

import HistoriqueImports from "./HistoriqueImports";

import Timesheet from "./Timesheet";

import VueEmployes from "./VueEmployes";

import CapaciteEquipe from "./CapaciteEquipe";

import RentabiliteMensuelle from "./RentabiliteMensuelle";

import GestionEmployes from "./GestionEmployes";

import Cashflow from "./Cashflow";

import { BrowserRouter as Router, Route, Routes, useLocation } from 'react-router-dom';

const PAGES = {
    
    ImportTimeneye: ImportTimeneye,
    
    Dashboard: Dashboard,
    
    VueBudgetGlobale: VueBudgetGlobale,
    
    PerformanceEmploye: PerformanceEmploye,
    
    AnalyseCapacite: AnalyseCapacite,
    
    HistoriqueImports: HistoriqueImports,
    
    Timesheet: Timesheet,
    
    VueEmployes: VueEmployes,
    
    CapaciteEquipe: CapaciteEquipe,
    
    RentabiliteMensuelle: RentabiliteMensuelle,
    
    GestionEmployes: GestionEmployes,
    
    Cashflow: Cashflow,
    
}

function _getCurrentPage(url) {
    if (url.endsWith('/')) {
        url = url.slice(0, -1);
    }
    let urlLastPart = url.split('/').pop();
    if (urlLastPart.includes('?')) {
        urlLastPart = urlLastPart.split('?')[0];
    }

    const pageName = Object.keys(PAGES).find(page => page.toLowerCase() === urlLastPart.toLowerCase());
    return pageName || Object.keys(PAGES)[0];
}

// Create a wrapper component that uses useLocation inside the Router context
function PagesContent() {
    const location = useLocation();
    const currentPage = _getCurrentPage(location.pathname);
    
    return (
        <Layout currentPageName={currentPage}>
            <Routes>            
                
                    <Route path="/" element={<ImportTimeneye />} />
                
                
                <Route path="/ImportTimeneye" element={<ImportTimeneye />} />
                
                <Route path="/Dashboard" element={<Dashboard />} />
                
                <Route path="/VueBudgetGlobale" element={<VueBudgetGlobale />} />
                
                <Route path="/PerformanceEmploye" element={<PerformanceEmploye />} />
                
                <Route path="/AnalyseCapacite" element={<AnalyseCapacite />} />
                
                <Route path="/HistoriqueImports" element={<HistoriqueImports />} />
                
                <Route path="/Timesheet" element={<Timesheet />} />
                
                <Route path="/VueEmployes" element={<VueEmployes />} />
                
                <Route path="/CapaciteEquipe" element={<CapaciteEquipe />} />
                
                <Route path="/RentabiliteMensuelle" element={<RentabiliteMensuelle />} />
                
                <Route path="/GestionEmployes" element={<GestionEmployes />} />
                
                <Route path="/Cashflow" element={<Cashflow />} />
                
            </Routes>
        </Layout>
    );
}

export default function Pages() {
    return (
        <Router>
            <PagesContent />
        </Router>
    );
}