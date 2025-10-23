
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
import { Progress } from "@/components/ui/progress";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';
import { Users, TrendingUp, AlertTriangle, CheckCircle } from "lucide-react";

export default function AnalyseCapacite() {
  const [vueAnalyse, setVueAnalyse] = useState("globale");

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

  const semainesEcoulees = 6.5;

  // Calcul capacité globale
  const capaciteGlobale = useMemo(() => {
    if (!employes.length || !importsTimeneye.length) return null;

    const employesActifs = employes.filter(e => e.statut === "Actif");

    // Capacité totale annuelle
    const capaciteTotale = employesActifs.reduce((sum, e) => sum + e.cible_heures_annuelle, 0);

    // Heures réelles utilisées
    const heuresUtilisees = importsTimeneye
      .filter(imp => imp.annee_fiscale === "2025-2026")
      .reduce((sum, imp) => sum + (imp.heures_totales || 0), 0);

    // Projection annuelle
    const heuresProjetees = (heuresUtilisees / semainesEcoulees) * 52;

    // Taux d'utilisation
    const tauxUtilisation = capaciteTotale > 0 ? (heuresProjetees / capaciteTotale) * 100 : 0;

    // Capacité restante
    const capaciteRestante = capaciteTotale - heuresProjetees;
    const etpDisponibles = capaciteRestante / 1300;

    // Taux horaire moyen
    const tauxMoyen = employesActifs.length > 0
      ? importsTimeneye.reduce((sum, imp) => {
          const emp = employes.find(e => e.id === imp.employe_id);
          return sum + ((imp.heures_totales || 0) * (emp?.taux_horaire_individuel || 0));
        }, 0) / (heuresUtilisees || 1)
      : 269;

    // Revenus potentiels
    const revenusPotentiels = capaciteRestante * tauxMoyen;

    return {
      employesActifs: employesActifs.length,
      capaciteTotale,
      heuresUtilisees,
      heuresProjetees,
      tauxUtilisation,
      capaciteRestante,
      etpDisponibles,
      tauxMoyen,
      revenusPotentiels
    };
  }, [employes, importsTimeneye, semainesEcoulees]);

  // Capacité par direction
  const capaciteParDirection = useMemo(() => {
    if (!employes.length || !importsTimeneye.length) return [];

    const directions = ["Affaires publiques", "Admin", "Analyste", "Graphisme", "Web"];

    return directions.map(direction => {
      const employesDir = employes.filter(e => e.direction === direction && e.statut === "Actif");
      
      const capaciteDir = employesDir.reduce((sum, e) => sum + e.cible_heures_annuelle, 0);
      
      const heuresDir = importsTimeneye
        .filter(imp => {
          const emp = employes.find(e => e.id === imp.employe_id);
          return emp && emp.direction === direction && imp.annee_fiscale === "2025-2026";
        })
        .reduce((sum, imp) => sum + (imp.heures_totales || 0), 0);

      const projectionDir = (heuresDir / semainesEcoulees) * 52;
      const tauxUtilisationDir = capaciteDir > 0 ? (projectionDir / capaciteDir) * 100 : 0;
      const capaciteRestanteDir = capaciteDir - projectionDir;

      return {
        direction,
        employes: employesDir.length,
        capacite: capaciteDir,
        heuresUtilisees: heuresDir,
        projection: projectionDir,
        tauxUtilisation: tauxUtilisationDir,
        capaciteRestante: capaciteRestanteDir,
        etpDisponibles: capaciteRestanteDir / 1300
      };
    });
  }, [employes, importsTimeneye, semainesEcoulees]);

  // Employés avec capacité disponible
  const employesDisponibles = useMemo(() => {
    if (!employes.length || !importsTimeneye.length) return [];

    return employes
      .filter(e => e.statut === "Actif")
      .map(emp => {
        const heuresEmp = importsTimeneye
          .filter(imp => imp.employe_id === emp.id && imp.annee_fiscale === "2025-2026")
          .reduce((sum, imp) => sum + (imp.heures_totales || 0), 0);

        const projectionEmp = (heuresEmp / semainesEcoulees) * 52;
        const capaciteDisponible = emp.cible_heures_annuelle - projectionEmp;
        const tauxUtilisation = (projectionEmp / emp.cible_heures_annuelle) * 100;

        return {
          ...emp,
          heuresUtilisees: heuresEmp,
          projection: projectionEmp,
          capaciteDisponible,
          tauxUtilisation
        };
      })
      .filter(e => e.capaciteDisponible > 0)
      .sort((a, b) => b.capaciteDisponible - a.capaciteDisponible);
  }, [employes, importsTimeneye, semainesEcoulees]);

  // Recommandations
  const recommandations = useMemo(() => {
    if (!capaciteGlobale) return [];

    const recs = [];

    // Capacité globale
    if (capaciteGlobale.tauxUtilisation > 95) {
      recs.push({
        type: 'critical',
        titre: '🔴 Capacité saturée',
        message: `L'équipe est utilisée à ${capaciteGlobale.tauxUtilisation.toFixed(1)}%. Embauche recommandée.`,
        action: `Embaucher ${Math.ceil(Math.abs(capaciteGlobale.etpDisponibles))} ETP pour absorber la charge`
      });
    } else if (capaciteGlobale.capaciteRestante > 0 && capaciteGlobale.tauxUtilisation < 75) {
      recs.push({
        type: 'opportunity',
        titre: '🟢 Capacité disponible',
        message: `${capaciteGlobale.capaciteRestante.toFixed(0)}h disponibles (${capaciteGlobale.etpDisponibles.toFixed(1)} ETP)`,
        action: `Potentiel de ${(capaciteGlobale.revenusPotentiels / 1000).toFixed(0)}K$ de revenus additionnels`
      });
    }

    // Par direction
    capaciteParDirection.forEach(dir => {
      if (dir.tauxUtilisation > 95) {
        recs.push({
          type: 'warning',
          titre: `⚠️ ${dir.direction} saturée`,
          message: `Taux d'utilisation: ${dir.tauxUtilisation.toFixed(1)}%`,
          action: 'Éviter nouveaux mandats ou embaucher'
        });
      } else if (dir.capaciteRestante > 200 && dir.tauxUtilisation < 70) {
        recs.push({
          type: 'info',
          titre: `💡 ${dir.direction} a de la capacité`,
          message: `${dir.capaciteRestante.toFixed(0)}h disponibles`,
          action: 'Prioriser les ventes dans ce domaine'
        });
      }
    });

    return recs;
  }, [capaciteGlobale, capaciteParDirection]);

  // Données pour graphique
  const graphiqueData = capaciteParDirection.map(dir => ({
    direction: dir.direction,
    utilisees: dir.projection,
    disponibles: Math.max(0, dir.capaciteRestante),
    surcharge: Math.max(0, -dir.capaciteRestante)
  }));

  if (!capaciteGlobale) {
    return (
      <div className="p-6">
        <p className="text-gray-500">Chargement des données...</p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <span className="text-4xl">🎯</span>
            Analyse de Capacité
          </h1>
          <p className="text-gray-600 mt-1">Planification stratégique des ressources</p>
          <p className="text-sm text-gray-500 mt-1">
            Aide à la décision: embaucher, réallouer ou optimiser
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline">
            <span className="mr-2">📊</span> Exporter Analyse
          </Button>
        </div>
      </div>

      {/* KPIs Capacité Globale */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Employés actifs</p>
              <Users className="w-5 h-5 text-gray-400" />
            </div>
            <p className="text-3xl font-bold">{capaciteGlobale.employesActifs}</p>
            <p className="text-sm text-gray-500 mt-1">
              Capacité: {capaciteGlobale.capaciteTotale.toFixed(0)}h
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Taux d'utilisation</p>
              {capaciteGlobale.tauxUtilisation >= 75 && capaciteGlobale.tauxUtilisation <= 90 ? (
                <CheckCircle className="w-5 h-5 text-green-500" />
              ) : capaciteGlobale.tauxUtilisation > 95 ? (
                <AlertTriangle className="w-5 h-5 text-red-500" />
              ) : (
                <TrendingUp className="w-5 h-5 text-yellow-500" />
              )}
            </div>
            <p className="text-3xl font-bold">{capaciteGlobale.tauxUtilisation.toFixed(1)}%</p>
            <Progress value={capaciteGlobale.tauxUtilisation} className="h-2 mt-2" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Capacité restante</p>
            </div>
            <p className={`text-3xl font-bold ${
              capaciteGlobale.capaciteRestante >= 0 ? 'text-green-600' : 'text-red-600'
            }`}>
              {capaciteGlobale.capaciteRestante >= 0 
                ? `${capaciteGlobale.capaciteRestante.toFixed(0)}h` 
                : `⚠️ -${Math.abs(capaciteGlobale.capaciteRestante).toFixed(0)}h`}
            </p>
            <p className="text-sm text-gray-500 mt-1">
              = {capaciteGlobale.etpDisponibles.toFixed(1)} ETP
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Potentiel revenus</p>
            </div>
            <p className="text-3xl font-bold text-blue-600">
              {capaciteGlobale.capaciteRestante > 0 
                ? `${(capaciteGlobale.revenusPotentiels / 1000).toFixed(0)}K$` 
                : '0K$'}
            </p>
            <p className="text-sm text-gray-500 mt-1">
              Taux moy: {capaciteGlobale.tauxMoyen.toFixed(0)}$/h
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recommandations */}
      <Card>
        <CardContent className="pt-6">
          <h2 className="text-xl font-semibold mb-4">💡 Recommandations Stratégiques</h2>
          <div className="space-y-3">
            {recommandations.map((rec, idx) => (
              <div key={idx} className={`p-4 rounded-lg ${
                rec.type === 'critical' ? 'bg-red-50 border-l-4 border-red-500' :
                rec.type === 'warning' ? 'bg-yellow-50 border-l-4 border-yellow-500' :
                rec.type === 'opportunity' ? 'bg-green-50 border-l-4 border-green-500' :
                'bg-blue-50 border-l-4 border-blue-500'
              }`}>
                <p className="font-semibold mb-1">{rec.titre}</p>
                <p className="text-sm">{rec.message}</p>
                <p className="text-sm font-medium mt-1">→ {rec.action}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Graphique capacité par direction */}
      <Card>
        <CardContent className="pt-6">
          <h2 className="text-xl font-semibold mb-4">📊 Capacité par Direction</h2>
          <ResponsiveContainer width="100%" height={400}>
            <BarChart
              data={graphiqueData}
              layout="vertical"
              margin={{ top: 5, right: 30, left: 120, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" />
              <YAxis dataKey="direction" type="category" />
              <Tooltip />
              <Legend />
              <Bar dataKey="utilisees" stackId="a" fill="#10B981" name="Heures utilisées" />
              <Bar dataKey="disponibles" stackId="a" fill="#D1D5DB" name="Capacité disponible" />
              <Bar dataKey="surcharge" fill="#EF4444" name="Surcharge" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Tableau par direction */}
      <Card>
        <CardContent className="pt-6">
          <h2 className="text-xl font-semibold mb-4">📋 Détail par Direction</h2>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Direction</TableHead>
                  <TableHead className="text-right">Employés</TableHead>
                  <TableHead className="text-right">Capacité totale</TableHead>
                  <TableHead className="text-right">Projection</TableHead>
                  <TableHead className="text-right">Taux util.</TableHead>
                  <TableHead className="text-right">Capacité restante</TableHead>
                  <TableHead className="text-right">ETP disponibles</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {capaciteParDirection.map((dir) => (
                  <TableRow key={dir.direction}>
                    <TableCell className="font-medium">{dir.direction}</TableCell>
                    <TableCell className="text-right">{dir.employes}</TableCell>
                    <TableCell className="text-right">{dir.capacite.toFixed(0)}h</TableCell>
                    <TableCell className="text-right">{dir.projection.toFixed(0)}h</TableCell>
                    <TableCell className={`text-right font-semibold ${
                      dir.tauxUtilisation >= 75 && dir.tauxUtilisation <= 90 ? 'text-green-600' :
                      dir.tauxUtilisation > 95 ? 'text-red-600' : 'text-yellow-600'
                    }`}>
                      {dir.tauxUtilisation.toFixed(1)}%
                    </TableCell>
                    <TableCell className={`text-right ${
                      dir.capaciteRestante >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {dir.capaciteRestante >= 0 
                        ? `${dir.capaciteRestante.toFixed(0)}h` 
                        : `⚠️ ${Math.abs(dir.capaciteRestante).toFixed(0)}h`}
                    </TableCell>
                    <TableCell className="text-right">
                      {dir.etpDisponibles >= 0 
                        ? dir.etpDisponibles.toFixed(1) 
                        : `(${Math.abs(dir.etpDisponibles).toFixed(1)})`}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Employés avec capacité disponible */}
      {employesDisponibles.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <h2 className="text-xl font-semibold mb-4">
              👥 Employés avec Capacité Disponible ({employesDisponibles.length})
            </h2>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employé</TableHead>
                    <TableHead>Direction</TableHead>
                    <TableHead className="text-right">Projection</TableHead>
                    <TableHead className="text-right">Cible</TableHead>
                    <TableHead className="text-right">Taux util.</TableHead>
                    <TableHead className="text-right">Capacité dispo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {employesDisponibles.slice(0, 10).map((emp) => (
                    <TableRow key={emp.id}>
                      <TableCell className="font-medium">{emp.nom_complet}</TableCell>
                      <TableCell>{emp.direction}</TableCell>
                      <TableCell className="text-right">{emp.projection.toFixed(0)}h</TableCell>
                      <TableCell className="text-right">{emp.cible_heures_annuelle}h</TableCell>
                      <TableCell className="text-right">{emp.tauxUtilisation.toFixed(1)}%</TableCell>
                      <TableCell className="text-right text-green-600 font-semibold">
                        {emp.capaciteDisponible.toFixed(0)}h
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
