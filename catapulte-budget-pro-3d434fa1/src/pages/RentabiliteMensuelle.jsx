import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

export default function RentabiliteMensuelle() {
  const [moisSelectionne, setMoisSelectionne] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [equipeFiltre, setEquipeFiltre] = useState("toutes");

  const { data: employes = [] } = useQuery({
    queryKey: ['employes'],
    queryFn: () => base44.entities.Employé.list(),
  });

  const { data: importsTimeneye = [] } = useQuery({
    queryKey: ['imports-timeneye'],
    queryFn: () => base44.entities.ImportTimeneye.list(),
  });

  const { data: objectifs = [] } = useQuery({
    queryKey: ['objectifs-mensuels'],
    queryFn: () => base44.entities.ObjectifMensuel.list(),
  });

  const [annee, mois] = moisSelectionne.split('-').map(Number);

  // Indicateurs du mois sélectionné
  const indicateursMois = useMemo(() => {
    // Filtrer employés
    const employesFiltres = employes.filter(e => {
      if (e.statut !== "Actif") return false;
      if (equipeFiltre !== "toutes" && e.direction !== equipeFiltre) return false;
      return true;
    });

    // Heures travaillées ce mois
    const heuresMois = importsTimeneye
      .filter(imp => {
        const emp = employes.find(e => e.id === imp.employe_id);
        if (!emp) return false;
        if (equipeFiltre !== "toutes" && emp.direction !== equipeFiltre) return false;
        
        const dateFin = new Date(imp.periode_fin);
        return dateFin.getFullYear() === annee && (dateFin.getMonth() + 1) === mois;
      })
      .reduce((sum, imp) => sum + (imp.heures_facturables_clients || 0), 0);

    // Taux moyen
    const tauxMoyen = employesFiltres.length > 0
      ? employesFiltres.reduce((sum, e) => sum + e.taux_horaire_individuel, 0) / employesFiltres.length
      : 0;

    // Revenus projetés
    const revenusProjectes = heuresMois * tauxMoyen;

    // Salaires totaux du mois
    const salairesMois = employesFiltres.reduce((sum, e) => sum + (e.salaire_annuel / 12), 0);

    // Objectif du mois
    const premierJourMois = `${annee}-${String(mois).padStart(2, '0')}-01`;
    const objectifMois = objectifs.find(o => 
      o.mois === premierJourMois && 
      (equipeFiltre === "toutes" ? o.equipe === "TOTAL" : o.equipe === equipeFiltre)
    );

    const objectifRevenus = objectifMois?.objectif_revenu_mensuel || 320000;
    const revenusReels = objectifMois?.revenus_factures_reels || 0;
    
    const ecartObjectif = revenusReels > 0 ? revenusReels - objectifRevenus : revenusProjectes - objectifRevenus;
    const margeBrute = revenusReels > 0 ? revenusReels - salairesMois : revenusProjectes - salairesMois;
    const rentabilitePercent = revenusReels > 0 
      ? (margeBrute / revenusReels) * 100
      : revenusProjectes > 0 ? (margeBrute / revenusProjectes) * 100 : 0;

    return {
      objectifRevenus,
      revenusProjectes,
      revenusReels,
      ecartObjectif,
      salairesMois,
      margeBrute,
      rentabilitePercent
    };
  }, [employes, importsTimeneye, objectifs, annee, mois, equipeFiltre]);

  // Données pour le graphique (12 derniers mois)
  const graphiqueData = useMemo(() => {
    const data = [];
    const now = new Date(annee, mois - 1);
    
    for (let i = 11; i >= 0; i--) {
      const date = new Date(now);
      date.setMonth(date.getMonth() - i);
      const y = date.getFullYear();
      const m = date.getMonth() + 1;

      // Heures du mois
      const heures = importsTimeneye
        .filter(imp => {
          const dateFin = new Date(imp.periode_fin);
          return dateFin.getFullYear() === y && (dateFin.getMonth() + 1) === m;
        })
        .reduce((sum, imp) => sum + (imp.heures_facturables_clients || 0), 0);

      const tauxMoyen = 269; // Simplifié
      const revenusProj = heures * tauxMoyen;

      // Objectif
      const premierJour = `${y}-${String(m).padStart(2, '0')}-01`;
      const objectif = objectifs.find(o => o.mois === premierJour && o.equipe === "TOTAL");
      
      data.push({
        mois: `${date.toLocaleDateString('fr-CA', { month: 'short' })} ${y}`,
        objectif: objectif?.objectif_revenu_mensuel || 320000,
        projetes: revenusProj,
        reels: objectif?.revenus_factures_reels || 0
      });
    }

    return data;
  }, [importsTimeneye, objectifs, annee, mois]);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <span className="text-4xl">💰</span>
            Rentabilité Mensuelle
          </h1>
          <p className="text-gray-600 mt-1">Suivi de la rentabilité mois par mois</p>
        </div>
        <Button variant="outline">
          <span className="mr-2">📊</span> Exporter
        </Button>
      </div>

      {/* Filtres */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Mois</label>
              <input
                type="month"
                value={moisSelectionne}
                onChange={(e) => setMoisSelectionne(e.target.value)}
                className="px-3 py-2 border rounded-md"
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Équipe (optionnel)</label>
              <Select value={equipeFiltre} onValueChange={setEquipeFiltre}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="toutes">Toutes les équipes</SelectItem>
                  <SelectItem value="Affaires publiques">Affaires publiques</SelectItem>
                  <SelectItem value="Admin">Admin</SelectItem>
                  <SelectItem value="Analyste">Analyste</SelectItem>
                  <SelectItem value="Graphisme">Graphisme</SelectItem>
                  <SelectItem value="Web">Web</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Indicateurs globaux */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">Objectif revenus</p>
            <p className="text-3xl font-bold">{(indicateursMois.objectifRevenus / 1000).toFixed(0)}K$</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-blue-600">Revenus projetés</p>
            <p className="text-3xl font-bold text-blue-700">{(indicateursMois.revenusProjectes / 1000).toFixed(0)}K$</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">Revenus réels</p>
            <p className="text-3xl font-bold">
              {indicateursMois.revenusReels > 0 
                ? `${(indicateursMois.revenusReels / 1000).toFixed(0)}K$`
                : '—'}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              {indicateursMois.revenusReels === 0 ? 'À saisir en fin de mois' : 'Saisi'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">Écart vs objectif</p>
            <p className={`text-3xl font-bold ${
              indicateursMois.ecartObjectif >= 0 ? 'text-green-600' : 'text-red-600'
            }`}>
              {indicateursMois.ecartObjectif >= 0 ? '+' : ''}{(indicateursMois.ecartObjectif / 1000).toFixed(0)}K$
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">Salaires totaux</p>
            <p className="text-3xl font-bold">{(indicateursMois.salairesMois / 1000).toFixed(0)}K$</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">Marge brute</p>
            <p className="text-3xl font-bold">{(indicateursMois.margeBrute / 1000).toFixed(0)}K$</p>
          </CardContent>
        </Card>

        <Card className="col-span-2">
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">% Rentabilité</p>
            <p className={`text-4xl font-bold ${
              indicateursMois.rentabilitePercent >= 30 ? 'text-green-600' :
              indicateursMois.rentabilitePercent >= 15 ? 'text-yellow-600' :
              'text-red-600'
            }`}>
              {indicateursMois.rentabilitePercent.toFixed(1)}%
            </p>
            <Badge className={`mt-2 ${
              indicateursMois.rentabilitePercent >= 30 ? 'bg-green-100 text-green-800' :
              indicateursMois.rentabilitePercent >= 15 ? 'bg-yellow-100 text-yellow-800' :
              'bg-red-100 text-red-800'
            }`}>
              {indicateursMois.rentabilitePercent >= 30 ? '✅ Excellent' :
               indicateursMois.rentabilitePercent >= 15 ? '⚠️ Acceptable' :
               '🔴 Insuffisant'}
            </Badge>
          </CardContent>
        </Card>
      </div>

      {/* Graphique évolution */}
      <Card>
        <CardContent className="pt-6">
          <h2 className="text-xl font-semibold mb-4">📈 Évolution sur 12 mois</h2>
          <ResponsiveContainer width="100%" height={400}>
            <LineChart data={graphiqueData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="mois" />
              <YAxis />
              <Tooltip formatter={(value) => `${(value / 1000).toFixed(0)}K$`} />
              <Legend />
              <Line type="monotone" dataKey="objectif" stroke="#9CA3AF" strokeWidth={2} name="Objectif" strokeDasharray="5 5" />
              <Line type="monotone" dataKey="projetes" stroke="#3B82F6" strokeWidth={2} name="Revenus projetés" />
              <Line type="monotone" dataKey="reels" stroke="#10B981" strokeWidth={3} name="Revenus réels" />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}