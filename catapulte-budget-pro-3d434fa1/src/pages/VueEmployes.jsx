
import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TrendingUp, TrendingDown, AlertCircle } from "lucide-react";

export default function VueEmployes() {
  const [equipeFiltre, setEquipeFiltre] = useState("toutes");
  const [statutFiltre, setStatutFiltre] = useState("actif");
  const [moisSelectionne, setMoisSelectionne] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  const { data: employes = [] } = useQuery({
    queryKey: ['employes'],
    queryFn: () => base44.entities.Employé.list(),
  });

  const { data: importsTimeneye = [] } = useQuery({
    queryKey: ['imports-timeneye'],
    queryFn: () => base44.entities.ImportTimeneye.list(),
  });

  // Calculer les données par employé
  const employesData = useMemo(() => {
    if (!employes.length || !importsTimeneye.length) return [];

    const [annee, mois] = moisSelectionne.split('-').map(Number);

    return employes
      .filter(emp => {
        if (statutFiltre === "actif" && emp.statut !== "Actif") return false;
        if (equipeFiltre !== "toutes" && emp.direction !== equipeFiltre) return false;
        return true;
      })
      .map(emp => {
        // Heures travaillées ce mois
        const heuresMois = importsTimeneye
          .filter(imp => {
            if (imp.employe_id !== emp.id) return false;
            const dateFin = new Date(imp.periode_fin);
            return dateFin.getFullYear() === annee && (dateFin.getMonth() + 1) === mois;
          })
          .reduce((sum, imp) => sum + (imp.heures_totales || 0), 0);

        // Heures travaillées cette année
        const heuresAnnee = importsTimeneye
          .filter(imp => {
            if (imp.employe_id !== emp.id) return false;
            return imp.annee_fiscale === "2025-2026";
          })
          .reduce((sum, imp) => sum + (imp.heures_totales || 0), 0);

        // Calculs
        const tauxSouhaite = emp.taux_horaire_individuel || 0;
        const revenusProjectes = heuresMois * tauxSouhaite;
        
        // Taux réel = total revenus réels / total heures
        // Pour simplifier, on utilise le taux souhaité ici (à ajuster avec revenus réels plus tard)
        const tauxReel = tauxSouhaite;
        const ecartTaux = tauxReel - tauxSouhaite;
        const ecartTauxPercent = tauxSouhaite > 0 ? (ecartTaux / tauxSouhaite) * 100 : 0;

        return {
          ...emp,
          heuresMois,
          heuresAnnee,
          tauxSouhaite,
          tauxReel,
          ecartTaux,
          ecartTauxPercent,
          revenusProjectes
        };
      });
  }, [employes, importsTimeneye, moisSelectionne, equipeFiltre, statutFiltre]);

  // Stats globales
  const stats = useMemo(() => {
    const total = employesData.length;
    const totalHeuresMois = employesData.reduce((sum, e) => sum + e.heuresMois, 0);
    const totalRevenusProjectes = employesData.reduce((sum, e) => sum + e.revenusProjectes, 0);
    const totalSalaires = employesData.reduce((sum, e) => sum + (e.salaire_annuel / 12), 0);
    const margeProjectee = totalRevenusProjectes - totalSalaires;

    return {
      total,
      totalHeuresMois,
      totalRevenusProjectes,
      totalSalaires,
      margeProjectee,
      margePercent: totalRevenusProjectes > 0 ? (margeProjectee / totalRevenusProjectes) * 100 : 0
    };
  }, [employesData]);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <span className="text-4xl">👥</span>
            Vue Employés
          </h1>
          <p className="text-gray-600 mt-1">Suivi détaillé par employé - Taux et heures</p>
        </div>
        <Button variant="outline">
          <span className="mr-2">📊</span> Exporter
        </Button>
      </div>

      {/* Stats globales */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">Employés</p>
            <p className="text-3xl font-bold">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">Heures ce mois</p>
            <p className="text-3xl font-bold">{stats.totalHeuresMois.toFixed(0)}h</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">Revenus projetés</p>
            <p className="text-3xl font-bold">{(stats.totalRevenusProjectes / 1000).toFixed(0)}K$</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">Salaires mois</p>
            <p className="text-3xl font-bold">{(stats.totalSalaires / 1000).toFixed(0)}K$</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">Marge projetée</p>
            <p className={`text-3xl font-bold ${stats.margePercent >= 30 ? 'text-green-600' : stats.margePercent >= 15 ? 'text-yellow-600' : 'text-red-600'}`}>
              {stats.margePercent.toFixed(0)}%
            </p>
          </CardContent>
        </Card>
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
              <label className="text-sm font-medium mb-2 block">Équipe</label>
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

            <div>
              <label className="text-sm font-medium mb-2 block">Statut</label>
              <Select value={statutFiltre} onValueChange={setStatutFiltre}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="actif">Actifs uniquement</SelectItem>
                  <SelectItem value="tous">Tous</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tableau employés */}
      <Card>
        <CardContent className="pt-6">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Équipe</TableHead>
                  <TableHead className="text-right">Salaire annuel</TableHead>
                  <TableHead className="text-right">Taux souhaité</TableHead>
                  <TableHead className="text-right">Taux réel</TableHead>
                  <TableHead className="text-right">Heures mois</TableHead>
                  <TableHead className="text-right">Revenus projetés</TableHead>
                  <TableHead className="text-right">Écart taux</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employesData.map((emp) => (
                  <TableRow key={emp.id}>
                    <TableCell className="font-medium">{emp.nom_complet}</TableCell>
                    <TableCell>{emp.direction}</TableCell>
                    <TableCell className="text-right">{(emp.salaire_annuel / 1000).toFixed(0)}K$</TableCell>
                    <TableCell className="text-right">{emp.tauxSouhaite.toFixed(0)}$/h</TableCell>
                    <TableCell className="text-right">{emp.tauxReel.toFixed(0)}$/h</TableCell>
                    <TableCell className="text-right font-semibold">{emp.heuresMois.toFixed(1)}h</TableCell>
                    <TableCell className="text-right">{(emp.revenusProjectes / 1000).toFixed(1)}K$</TableCell>
                    <TableCell className="text-right">
                      {emp.ecartTauxPercent !== 0 ? (
                        <div className="flex items-center justify-end gap-1">
                          {emp.ecartTauxPercent > 0 ? (
                            <TrendingUp className="w-4 h-4 text-green-600" />
                          ) : (
                            <TrendingDown className="w-4 h-4 text-red-600" />
                          )}
                          <span className={emp.ecartTauxPercent > 0 ? 'text-green-600' : 'text-red-600'}>
                            {emp.ecartTauxPercent > 0 ? '+' : ''}{emp.ecartTauxPercent.toFixed(0)}%
                          </span>
                        </div>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
