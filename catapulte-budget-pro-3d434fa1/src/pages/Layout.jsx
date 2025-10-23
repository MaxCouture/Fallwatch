

import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  DollarSign,
  Calendar,
  Users,
  Target,
  Upload,
  Bell,
  Settings,
  Menu,
  X
} from "lucide-react";

export default function Layout({ children, currentPageName }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const location = useLocation();

  const { data: alertes = [] } = useQuery({
    queryKey: ['alertes-non-lues'],
    queryFn: async () => {
      const all = await base44.entities.AlerteSysteme.list();
      return all.filter(a => a.statut === "Non lu");
    },
    refetchInterval: 60000
  });

  const navigationItems = [
    {
      section: "VUE D'ENSEMBLE",
      items: [
        { name: "Dashboard", icon: LayoutDashboard, page: "Dashboard" }
      ]
    },
    {
      section: "BUDGET & PRÉVISIONS",
      items: [
        { name: "Vue Budget Globale", icon: DollarSign, page: "VueBudgetGlobale" },
        { name: "Cashflow", icon: Calendar, page: "Cashflow" }
      ]
    },
    {
      section: "RESSOURCES",
      items: [
        { name: "Employés", icon: Users, page: "GestionEmployes" },
        { name: "Performance par Employé", icon: Users, page: "PerformanceEmploye" },
        { name: "Analyse de Capacité", icon: Target, page: "AnalyseCapacite" },
        { name: "Timesheet", icon: Calendar, page: "Timesheet" }
      ]
    },
    {
      section: "OUTILS",
      items: [
        { name: "Import Timeneye", icon: Upload, page: "ImportTimeneye" },
        {
          name: "Alertes",
          icon: Bell,
          page: "Alertes",
          badge: alertes.length > 0 ? alertes.length : null
        }
      ]
    }
  ];

  const isActive = (page) => currentPageName === page;

  const getBreadcrumbs = () => {
    const breadcrumbs = [{ name: "Accueil", page: "Dashboard" }];

    if (currentPageName === "Dashboard") {
      return breadcrumbs;
    }

    // Budget & Prévisions
    if (["VueBudgetGlobale", "Cashflow"].includes(currentPageName)) {
      breadcrumbs.push({ name: "Budget & Prévisions", page: null });
      if (currentPageName === "VueBudgetGlobale") breadcrumbs.push({ name: "Vue Budget Globale", page: currentPageName });
      if (currentPageName === "Cashflow") breadcrumbs.push({ name: "Cashflow", page: currentPageName });
    }

    // Ressources
    if (["GestionEmployes", "PerformanceEmploye", "AnalyseCapacite", "Timesheet"].includes(currentPageName)) {
      breadcrumbs.push({ name: "Ressources", page: null });
      if (currentPageName === "GestionEmployes") breadcrumbs.push({ name: "Employés", page: currentPageName });
      if (currentPageName === "PerformanceEmploye") breadcrumbs.push({ name: "Performance par Employé", page: currentPageName });
      if (currentPageName === "AnalyseCapacite") breadcrumbs.push({ name: "Analyse de Capacité", page: currentPageName });
      if (currentPageName === "Timesheet") breadcrumbs.push({ name: "Timesheet", page: currentPageName });
    }

    // Outils
    if (["ImportTimeneye", "Alertes"].includes(currentPageName)) {
      breadcrumbs.push({ name: "Outils", page: null });
      if (currentPageName === "ImportTimeneye") breadcrumbs.push({ name: "Import Timeneye", page: currentPageName });
      if (currentPageName === "Alertes") breadcrumbs.push({ name: "Alertes", page: currentPageName });
    }

    return breadcrumbs;
  };

  const breadcrumbs = getBreadcrumbs();

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 z-40 h-screen transition-transform ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        } bg-gradient-to-b from-slate-800 to-slate-900 border-r border-slate-700 w-64 lg:translate-x-0`}
      >
        <div className="h-full flex flex-col">
          {/* Logo */}
          <div className="p-6 border-b border-slate-700">
            <h1 className="text-xl font-bold text-white">🏢 CATAPULTE</h1>
            <p className="text-sm text-slate-400">Gestion Budgétaire</p>
          </div>

          {/* Navigation */}
          <nav className="flex-1 overflow-y-auto py-4 px-3">
            {navigationItems.map((section, idx) => (
              <div key={idx} className="mb-6">
                <h3 className="px-3 mb-2 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {section.section}
                </h3>
                <ul className="space-y-1">
                  {section.items.map((item, itemIdx) => (
                    <li key={itemIdx}>
                      <Link
                        to={createPageUrl(item.page)}
                        className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
                          isActive(item.page)
                            ? "bg-slate-700 text-white font-semibold border-l-4 border-blue-500"
                            : "text-slate-300 hover:bg-slate-700/50 hover:text-white"
                        }`}
                      >
                        <item.icon className="w-5 h-5" />
                        <span className="flex-1">{item.name}</span>
                        {item.badge && (
                          <span className="px-2 py-0.5 text-xs font-semibold bg-red-500 text-white rounded-full animate-pulse">
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          {/* User Menu */}
          <div className="p-4 border-t border-slate-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white font-semibold">
                U
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-white">Utilisateur</p>
                <p className="text-xs text-slate-400">Direction</p>
              </div>
              <button
                onClick={() => base44.auth.logout()}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors"
                title="Déconnexion"
              >
                <Settings className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile menu button */}
      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="fixed top-4 left-4 z-50 lg:hidden p-2 bg-slate-800 text-white rounded-lg shadow-lg"
      >
        {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
      </button>

      {/* Main content */}
      <div className="lg:ml-64">
        {/* Breadcrumbs */}
        <div className="bg-white border-b border-gray-200 px-6 py-3">
          <nav className="flex" aria-label="Breadcrumb">
            <ol className="flex items-center space-x-2 text-sm">
              {breadcrumbs.map((crumb, idx) => (
                <li key={idx} className="flex items-center">
                  {idx > 0 && <span className="mx-2 text-gray-400">/</span>}
                  {crumb.page && idx < breadcrumbs.length - 1 ? (
                    <Link
                      to={createPageUrl(crumb.page)}
                      className="text-gray-600 hover:text-gray-900 hover:underline"
                    >
                      {crumb.name}
                    </Link>
                  ) : (
                    <span className={idx === breadcrumbs.length - 1 ? "text-gray-900 font-medium" : "text-gray-600"}>
                      {crumb.name}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        </div>

        {/* Page content */}
        <main>{children}</main>
      </div>

      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
}

