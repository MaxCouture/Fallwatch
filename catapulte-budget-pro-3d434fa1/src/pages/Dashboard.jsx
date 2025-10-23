
import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import DataFreshness from "../components/dashboard/DataFreshness"; // New import

export default function Dashboard() {
  const { data: employes = [] } = useQuery({
    queryKey: ['employes'],
    queryFn: () => base44.entities.Employé.list(),
  });

  const { data: importsTimeneye = [] } = useQuery({
    queryKey: ['imports-timeneye'],
    queryFn: () => base44.entities.ImportTimeneye.list(),
  });

  const { data: budgets = [] } = useQuery({
    queryKey: ['budgets'],
    queryFn: () => base44.entities.Budget2026.list(),
  });

  // Calcul de la fraîcheur des données
  const dernierImport = useMemo(() => {
    if (!importsTimeneye.length) return null;
    
    // Trouver l'import le plus récent
    const sorted = [...importsTimeneye].sort((a, b) => 
      new Date(b.periode_fin) - new Date(a.periode_fin)
    );
    
    return sorted[0];
  }, [importsTimeneye]);

  // Identifier les employés avec données obsolètes
  const employesObsoletes = useMemo(() => {
    if (!employes.length || !importsTimeneye.length) return [];
    
    const maintenant = new Date();
    const seuilJours = 7;
    
    return employes.filter(emp => {
      const importsEmp = importsTimeneye.filter(imp => imp.employe_id === emp.id);
      if (importsEmp.length === 0) return true; // Employee has no import data

      const plusRecent = importsEmp.sort((a, b) => 
        new Date(b.periode_fin) - new Date(a.periode_fin)
      )[0];
      
      const joursDepuis = Math.floor(
        (maintenant.getTime() - new Date(plusRecent.periode_fin).getTime()) / (1000 * 60 * 60 * 24)
      );
      
      return joursDepuis > seuilJours;
    });
  }, [employes, importsTimeneye]);

  const semainesEcoulees = 6.5;
  const objectifRevenus = 3840000;
  const budgetSalarial = 2744499;

  const heuresReelles = importsTimeneye
    .filter(imp => imp.annee_fiscale === "2025-2026")
    .reduce((sum, imp) => sum + (imp.heures_totales || 0), 0);

  const heuresProjetees = (heuresReelles / semainesEcoulees) * 52;

  const tauxHoraireMoyen = employes.length > 0
    ? importsTimeneye.reduce((sum, imp) => {
        const emp = employes.find(e => e.id === imp.employe_id);
        return sum + ((imp.heures_totales || 0) * (emp?.taux_horaire_individuel || 0));
      }, 0) / (heuresReelles || 1)
    : 269;

  const revenusProjectes = heuresProjetees * tauxHoraireMoyen;
  const margeBrute = revenusProjectes - budgetSalarial;
  const margePercent = revenusProjectes > 0 ? (margeBrute / revenusProjectes) * 100 : 0;

  const capaciteTotale = employes
    .filter(e => e.statut === "Actif")
    .reduce((sum, e) => sum + e.cible_heures_annuelle, 0);

  const tauxUtilisation = capaciteTotale > 0 ? (heuresProjetees / capaciteTotale) * 100 : 0;

  const employesActifs = employes.filter(e => e.statut === "Actif");

  const performanceEmployes = employesActifs.map(emp => {
    const heuresEmp = importsTimeneye
      .filter(imp => imp.employe_id === emp.id && imp.annee_fiscale === "2025-2026")
      .reduce((sum, imp) => sum + (imp.heures_totales || 0), 0);
    
    const heuresProjetees = (heuresEmp / semainesEcoulees) * 52;
    const progression = (heuresProjetees / emp.cible_heures_annuelle) * 100;
    
    return {
      ...emp,
      heuresReelles: heuresEmp,
      heuresProjetees,
      progression
    };
  });

  const topPerformers = [...performanceEmployes]
    .sort((a, b) => b.progression - a.progression)
    .slice(0, 5);

  const bottomPerformers = [...performanceEmployes]
    .sort((a, b) => a.progression - b.progression)
    .slice(0, 5);

  return (
    <div className="p-6 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <span className="text-4xl">📊</span>
            Dashboard Exécutif
          </h1>
          <p className="text-gray-600 mt-1">Vue d'ensemble de la performance</p>
          <p className="text-sm text-gray-500 mt-1">
            Dernière mise à jour: {new Date().toLocaleString('fr-CA')}
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => window.location.reload()}>
            <span className="mr-2">🔄</span> Rafraîchir
          </Button>
          <Link to={createPageUrl("ImportTimeneye")}>
            <Button className="bg-blue-600 hover:bg-blue-700">
              <span className="mr-2">📥</span> Importer Timeneye
            </Button>
          </Link>
        </div>
      </div>

      {/* Data Freshness Indicator */}
      <DataFreshness 
        dernierImport={dernierImport}
        employesObsoletes={employesObsoletes}
      />

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="bg-white shadow-sm hover:shadow-md transition-shadow">
          <CardContent className="pt-6">
            <div className="flex justify-between items-start mb-2">
              <h3 className="text-sm font-medium text-gray-600">Revenus Projetés</h3>
              <span className="text-2xl">💰</span>
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {(revenusProjectes / 1000000).toFixed(2)}M$
            </p>
            <p className="text-sm text-gray-500 mt-2">
              Objectif: {(objectifRevenus / 1000000).toFixed(2)}M$ 
              <Badge className={`ml-2 ${
                revenusProjectes >= objectifRevenus ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
              }`}>
                {((revenusProjectes / objectifRevenus) * 100).toFixed(0)}%
              </Badge>
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white shadow-sm hover:shadow-md transition-shadow">
          <CardContent className="pt-6">
            <div className="flex justify-between items-start mb-2">
              <h3 className="text-sm font-medium text-gray-600">Marge Brute</h3>
              <span className="text-2xl">📈</span>
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {(margeBrute / 1000000).toFixed(2)}M$
            </p>
            <p className="text-sm text-gray-500 mt-2">
              Marge: 
              <Badge className={`ml-2 ${
                margePercent >= 30 ? 'bg-green-100 text-green-800' : 
                margePercent >= 15 ? 'bg-yellow-100 text-yellow-800' : 
                'bg-red-100 text-red-800'
              }`}>
                {margePercent.toFixed(1)}%
              </Badge>
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white shadow-sm hover:shadow-md transition-shadow">
          <CardContent className="pt-6">
            <div className="flex justify-between items-start mb-2">
              <h3 className="text-sm font-medium text-gray-600">Capacité Utilisée</h3>
              <span className="text-2xl">⚡</span>
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {tauxUtilisation.toFixed(0)}%
            </p>
            <p className="text-sm text-gray-500 mt-2">
              {heuresProjetees.toFixed(0)}h / {capaciteTotale.toFixed(0)}h
              <Badge className={`ml-2 ${
                tauxUtilisation >= 75 && tauxUtilisation <= 90 ? 'bg-green-100 text-green-800' : 
                tauxUtilisation > 95 ? 'bg-red-100 text-red-800' : 
                'bg-yellow-100 text-yellow-800'
              }`}>
                {tauxUtilisation >= 75 && tauxUtilisation <= 90 ? 'Optimal' : 
                 tauxUtilisation > 95 ? 'Saturé' : 'Sous-utilisé'}
              </Badge>
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white shadow-sm hover:shadow-md transition-shadow">
          <CardContent className="pt-6">
            <div className="flex justify-between items-start mb-2">
              <h3 className="text-sm font-medium text-gray-600">Équipe Active</h3>
              <span className="text-2xl">👥</span>
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {employesActifs.length}
            </p>
            <p className="text-sm text-gray-500 mt-2">
              employés actifs
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Top & Bottom Performers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardContent className="pt-6">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
              <span>🌟</span> Top 5 Performers
            </h2>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employé</TableHead>
                  <TableHead className="text-right">Progression</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topPerformers.map((emp) => (
                  <TableRow key={emp.id}>
                    <TableCell className="font-medium">{emp.nom_complet}</TableCell>
                    <TableCell className="text-right">
                      <Badge className="bg-green-100 text-green-800">
                        {emp.progression.toFixed(0)}%
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
              <span>⚠️</span> Attention Requise
            </h2>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employé</TableHead>
                  <TableHead className="text-right">Progression</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bottomPerformers.map((emp) => (
                  <TableRow key={emp.id}>
                    <TableCell className="font-medium">{emp.nom_complet}</TableCell>
                    <TableCell className="text-right">
                      <Badge className={
                        emp.progression < 70 ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'
                      }>
                        {emp.progression.toFixed(0)}%
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
