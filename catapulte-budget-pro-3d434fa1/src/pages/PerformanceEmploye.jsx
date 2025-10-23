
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
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Search, TrendingUp, TrendingDown, Minus } from "lucide-react";

export default function PerformanceEmploye() {
  const [directionFiltre, setDirectionFiltre] = useState("toutes");
  const [recherche, setRecherche] = useState("");
  const [triPar, setTriPar] = useState("progression-desc");

  const { data: employes = [] } = useQuery({
    queryKey: ['employes'],
    queryFn: () => base44.entities.Employé.list(),
  });

  const { data: importsTimeneye = [] } = useQuery({
    queryKey: ['imports-timeneye'],
    queryFn: () => base44.entities.ImportTimeneye.list(),
  });

  const semainesEcoulees = 6.5;
  const semainesFiscalesEcoulees = Math.ceil(semainesEcoulees);

  // Calculer la performance de chaque employé
  const performanceEmployes = useMemo(() => {
    if (!employes.length || !importsTimeneye.length) return [];

    return employes
      .filter(emp => emp.statut === "Actif")
      .map(emp => {
        // Heures réelles depuis début année fiscale
        const heuresReelles = importsTimeneye
          .filter(imp => imp.employe_id === emp.id && imp.annee_fiscale === "2025-2026")
          .reduce((sum, imp) => sum + (imp.heures_totales || 0), 0);

        // Projection annuelle
        const heuresProjetees = (heuresReelles / semainesEcoulees) * 52;

        // Progression vs cible
        const progression = emp.cible_heures_annuelle > 0 
          ? (heuresProjetees / emp.cible_heures_annuelle) * 100 
          : 0;

        // Revenus générés
        const revenusGeneres = heuresReelles * emp.taux_horaire_individuel;
        const revenusProjectes = heuresProjetees * emp.taux_horaire_individuel;

        // Marge (revenus - salaire)
        const margeProjetee = revenusProjectes - emp.salaire_annuel;
        const margePercent = revenusProjectes > 0 ? (margeProjetee / revenusProjectes) * 100 : 0;

        // Statut
        let statut = 'On track';
        if (progression >= 100) statut = 'Top Performer';
        else if (progression >= 85) statut = 'On track';
        else if (progression >= 70) statut = 'À surveiller';
        else statut = 'En retard';

        // Heures moyennes par semaine
        const heuresMoyennesSemaine = heuresReelles / semainesEcoulees;

        return {
          ...emp,
          heuresReelles,
          heuresProjetees,
          progression,
          revenusGeneres,
          revenusProjectes,
          margeProjetee,
          margePercent,
          statut,
          heuresMoyennesSemaine
        };
      });
  }, [employes, importsTimeneye, semainesEcoulees]);

  // Filtrage et tri
  const employesFiltres = useMemo(() => {
    let filtered = performanceEmployes;

    // Filtre par direction
    if (directionFiltre !== "toutes") {
      filtered = filtered.filter(emp => emp.direction === directionFiltre);
    }

    // Recherche par nom
    if (recherche) {
      filtered = filtered.filter(emp => 
        emp.nom_complet.toLowerCase().includes(recherche.toLowerCase())
      );
    }

    // Tri
    filtered = [...filtered].sort((a, b) => {
      switch (triPar) {
        case 'progression-desc':
          return b.progression - a.progression;
        case 'progression-asc':
          return a.progression - b.progression;
        case 'heures-desc':
          return b.heuresProjetees - a.heuresProjetees;
        case 'heures-asc':
          return a.heuresProjetees - b.heuresProjetees;
        case 'marge-desc':
          return b.margePercent - a.margePercent;
        case 'marge-asc':
          return a.margePercent - b.margePercent;
        case 'nom-asc':
          return a.nom_complet.localeCompare(b.nom_complet);
        case 'nom-desc':
          return b.nom_complet.localeCompare(a.nom_complet);
        default:
          return 0;
      }
    });

    return filtered;
  }, [performanceEmployes, directionFiltre, recherche, triPar]);

  // Statistiques globales
  const stats = useMemo(() => {
    const total = performanceEmployes.length;
    const topPerformers = performanceEmployes.filter(e => e.statut === 'Top Performer').length;
    const onTrack = performanceEmployes.filter(e => e.statut === 'On track').length;
    const aSurveiller = performanceEmployes.filter(e => e.statut === 'À surveiller').length;
    const enRetard = performanceEmployes.filter(e => e.statut === 'En retard').length;

    const progressionMoyenne = total > 0
      ? performanceEmployes.reduce((sum, e) => sum + e.progression, 0) / total
      : 0;

    return {
      total,
      topPerformers,
      onTrack,
      aSurveiller,
      enRetard,
      progressionMoyenne
    };
  }, [performanceEmployes]);

  const getStatusColor = (statut) => {
    switch (statut) {
      case 'Top Performer':
        return 'bg-green-100 text-green-800';
      case 'On track':
        return 'bg-blue-100 text-blue-800';
      case 'À surveiller':
        return 'bg-yellow-100 text-yellow-800';
      case 'En retard':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getProgressionIcon = (progression) => {
    if (progression >= 100) return <TrendingUp className="w-4 h-4 text-green-600" />;
    if (progression >= 85) return <Minus className="w-4 h-4 text-blue-600" />;
    return <TrendingDown className="w-4 h-4 text-red-600" />;
  };

  return (
    <div className="p-6 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <span className="text-4xl">👥</span>
            Performance par Employé
          </h1>
          <p className="text-gray-600 mt-1">Suivi détaillé de la performance individuelle</p>
          <p className="text-sm text-gray-500 mt-1">
            {employes.filter(e => e.statut === "Actif").length} employés actifs • Semaine {semainesFiscalesEcoulees}/52
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline">
            <span className="mr-2">📄</span> Exporter Fiches
          </Button>
        </div>
      </div>

      {/* Statistiques globales */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">Total employés</p>
            <p className="text-3xl font-bold">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-green-600">Top Performers</p>
            <p className="text-3xl font-bold text-green-700">{stats.topPerformers}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-blue-600">On Track</p>
            <p className="text-3xl font-bold text-blue-700">{stats.onTrack}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-yellow-600">À surveiller</p>
            <p className="text-3xl font-bold text-yellow-700">{stats.aSurveiller}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-red-600">En retard</p>
            <p className="text-3xl font-bold text-red-700">{stats.enRetard}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filtres et recherche */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[250px]">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Rechercher un employé..."
                  value={recherche}
                  onChange={(e) => setRecherche(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <Select value={directionFiltre} onValueChange={setDirectionFiltre}>
              <SelectTrigger className="w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="toutes">Toutes les directions</SelectItem>
                <SelectItem value="Affaires publiques">Affaires publiques</SelectItem>
                <SelectItem value="Admin">Admin</SelectItem>
                <SelectItem value="Analyste">Analyste</SelectItem>
                <SelectItem value="Graphisme">Graphisme</SelectItem>
                <SelectItem value="Web">Web</SelectItem>
              </SelectContent>
            </Select>

            <Select value={triPar} onValueChange={setTriPar}>
              <SelectTrigger className="w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="progression-desc">Progression (↓)</SelectItem>
                <SelectItem value="progression-asc">Progression (↑)</SelectItem>
                <SelectItem value="heures-desc">Heures projetées (↓)</SelectItem>
                <SelectItem value="heures-asc">Heures projetées (↑)</SelectItem>
                <SelectItem value="marge-desc">Marge (↓)</SelectItem>
                <SelectItem value="marge-asc">Marge (↑)</SelectItem>
                <SelectItem value="nom-asc">Nom (A-Z)</SelectItem>
                <SelectItem value="nom-desc">Nom (Z-A)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <p className="text-sm text-gray-600">
              {employesFiltres.length} employé(s) affiché(s)
            </p>
            <p className="text-sm text-gray-600">
              Progression moyenne: <span className="font-semibold">{stats.progressionMoyenne.toFixed(1)}%</span>
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Tableau des performances */}
      <Card>
        <CardContent className="pt-6">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]"></TableHead>
                  <TableHead>Employé</TableHead>
                  <TableHead>Direction</TableHead>
                  <TableHead className="text-right">Heures réelles</TableHead>
                  <TableHead className="text-right">Heures/sem</TableHead>
                  <TableHead className="text-right">Projection</TableHead>
                  <TableHead className="text-right">Cible</TableHead>
                  <TableHead>Progression</TableHead>
                  <TableHead className="text-right">Revenus proj.</TableHead>
                  <TableHead className="text-right">Marge</TableHead>
                  <TableHead>Statut</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employesFiltres.map((emp) => (
                  <TableRow key={emp.id}>
                    <TableCell>
                      {getProgressionIcon(emp.progression)}
                    </TableCell>
                    <TableCell className="font-medium">{emp.nom_complet}</TableCell>
                    <TableCell>{emp.direction}</TableCell>
                    <TableCell className="text-right">{emp.heuresReelles.toFixed(0)}h</TableCell>
                    <TableCell className="text-right">{emp.heuresMoyennesSemaine.toFixed(1)}h</TableCell>
                    <TableCell className="text-right font-semibold">{emp.heuresProjetees.toFixed(0)}h</TableCell>
                    <TableCell className="text-right">{emp.cible_heures_annuelle}h</TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <Progress value={Math.min(emp.progression, 100)} className="h-2" />
                        <p className="text-sm font-semibold">{emp.progression.toFixed(1)}%</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">{(emp.revenusProjectes / 1000).toFixed(0)}K$</TableCell>
                    <TableCell className={`text-right font-semibold ${
                      emp.margePercent >= 30 ? 'text-green-600' : 
                      emp.margePercent >= 15 ? 'text-yellow-600' : 'text-red-600'
                    }`}>
                      {emp.margePercent.toFixed(1)}%
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(emp.statut)}>
                        {emp.statut}
                      </Badge>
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
