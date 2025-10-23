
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
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Calendar, TrendingUp, Clock, Search } from "lucide-react";

export default function Timesheet() {
  const [periodeVue, setPeriodeVue] = useState("semaine"); // semaine, mois, annee
  const [employeFiltre, setEmployeFiltre] = useState("tous");
  const [directionFiltre, setDirectionFiltre] = useState("toutes");
  const [recherche, setRecherche] = useState("");

  const { data: employes = [] } = useQuery({
    queryKey: ['employes'],
    queryFn: () => base44.entities.Employé.list(),
  });

  const { data: importsTimeneye = [] } = useQuery({
    queryKey: ['imports-timeneye'],
    queryFn: () => base44.entities.ImportTimeneye.list('-created_date'),
  });

  // Calculer les heures par employé et par période
  const heuresParPeriode = useMemo(() => {
    if (!employes.length || !importsTimeneye.length) return [];

    const employesActifs = employes.filter(e => e.statut === "Actif");

    return employesActifs.map(emp => {
      // Tous les imports de cet employé
      const importsEmp = importsTimeneye.filter(imp => imp.employe_id === emp.id);

      // Calculer heures par semaine
      const semainesData = {};
      importsEmp.forEach(imp => {
        const semaine = imp.semaine_fiscale;
        if (semaine) {
          if (!semainesData[semaine]) {
            semainesData[semaine] = {
              semaine,
              heures: 0,
              date: imp.periode_fin
            };
          }
          // Pour éviter double comptage, prendre le plus récent pour chaque semaine
          const existant = semainesData[semaine];
          if (new Date(imp.created_date) > new Date(existant.date)) {
            semainesData[semaine] = {
              semaine,
              heures: imp.heures_facturables_clients,
              date: imp.periode_fin
            };
          }
        }
      });

      const semaines = Object.values(semainesData).sort((a, b) => a.semaine - b.semaine);

      // Calculer moyennes
      const totalHeures = semaines.reduce((sum, s) => sum + s.heures, 0);
      const moyenneSemaine = semaines.length > 0 ? totalHeures / semaines.length : 0;
      const dernieresSemaines = semaines.slice(-4); // 4 dernières semaines
      const moyenneRecente = dernieresSemaines.length > 0
        ? dernieresSemaines.reduce((sum, s) => sum + s.heures, 0) / dernieresSemaines.length
        : 0;

      // Tendance (comparer moyenne récente vs moyenne globale)
      const tendance = moyenneSemaine > 0 
        ? ((moyenneRecente - moyenneSemaine) / moyenneSemaine) * 100
        : 0;

      return {
        ...emp,
        semaines,
        totalHeures,
        moyenneSemaine,
        moyenneRecente,
        tendance,
        dernierImport: semaines.length > 0 ? semaines[semaines.length - 1].date : null
      };
    });
  }, [employes, importsTimeneye]);

  // Filtrage
  const employesFiltres = useMemo(() => {
    let filtered = heuresParPeriode;

    if (employeFiltre !== "tous") {
      filtered = filtered.filter(e => e.id === employeFiltre);
    }

    if (directionFiltre !== "toutes") {
      filtered = filtered.filter(e => e.direction === directionFiltre);
    }

    if (recherche) {
      filtered = filtered.filter(e =>
        e.nom_complet.toLowerCase().includes(recherche.toLowerCase())
      );
    }

    return filtered;
  }, [heuresParPeriode, employeFiltre, directionFiltre, recherche]);

  // Stats globales
  const stats = useMemo(() => {
    const totalEmployes = employesFiltres.length;
    const totalHeures = employesFiltres.reduce((sum, e) => sum + e.totalHeures, 0);
    const moyenneGlobale = totalEmployes > 0 
      ? employesFiltres.reduce((sum, e) => sum + e.moyenneSemaine, 0) / totalEmployes
      : 0;

    return {
      totalEmployes,
      totalHeures,
      moyenneGlobale
    };
  }, [employesFiltres]);

  // Données pour graphique global
  const graphiqueGlobal = useMemo(() => {
    if (employesFiltres.length === 0) return [];

    // Trouver toutes les semaines
    const toutesLesSemaines = new Set();
    employesFiltres.forEach(emp => {
      emp.semaines.forEach(s => toutesLesSemaines.add(s.semaine));
    });

    const semainesArray = Array.from(toutesLesSemaines).sort((a, b) => a - b);

    return semainesArray.map(sem => {
      const data = { semaine: `S${sem}` };
      
      employesFiltres.forEach(emp => {
        const semaineData = emp.semaines.find(s => s.semaine === sem);
        data[emp.nom_complet] = semaineData ? semaineData.heures : 0;
      });

      return data;
    });
  }, [employesFiltres]);

  const getTendanceIcon = (tendance) => {
    if (tendance > 10) return '📈';
    if (tendance < -10) return '📉';
    return '➡️';
  };

  const getTendanceColor = (tendance) => {
    if (tendance > 10) return 'text-green-600';
    if (tendance < -10) return 'text-red-600';
    return 'text-gray-600';
  };

  return (
    <div className="p-6 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <span className="text-4xl">⏱️</span>
            Timesheet - Heures Détaillées
          </h1>
          <p className="text-gray-600 mt-1">Suivi des heures par employé et par période</p>
          <p className="text-sm text-gray-500 mt-1">
            Année fiscale 2025-2026
          </p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline">
            <Calendar className="w-4 h-4 mr-2" />
            Exporter Timesheet
          </Button>
        </div>
      </div>

      {/* Stats globales */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Employés suivis</p>
              <Clock className="w-5 h-5 text-gray-400" />
            </div>
            <p className="text-3xl font-bold">{stats.totalEmployes}</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Total heures (cumulé)</p>
              <TrendingUp className="w-5 h-5 text-gray-400" />
            </div>
            <p className="text-3xl font-bold">{stats.totalHeures.toFixed(0)}h</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm text-gray-600">Moyenne par semaine</p>
            </div>
            <p className="text-3xl font-bold">{stats.moyenneGlobale.toFixed(1)}h</p>
            <p className="text-sm text-gray-500 mt-1">par employé</p>
          </CardContent>
        </Card>
      </div>

      {/* Filtres */}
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

            <Select value={employeFiltre} onValueChange={setEmployeFiltre}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Tous les employés" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="tous">Tous les employés</SelectItem>
                {employes.filter(e => e.statut === "Actif").map(emp => (
                  <SelectItem key={emp.id} value={emp.id}>{emp.nom_complet}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Graphique global */}
      {employesFiltres.length <= 5 && graphiqueGlobal.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <h2 className="text-xl font-semibold mb-4">📊 Heures par Semaine</h2>
            <ResponsiveContainer width="100%" height={400}>
              <LineChart data={graphiqueGlobal}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="semaine" />
                <YAxis label={{ value: 'Heures', angle: -90, position: 'insideLeft' }} />
                <Tooltip />
                <Legend />
                {employesFiltres.map((emp, idx) => (
                  <Line 
                    key={emp.id}
                    type="monotone" 
                    dataKey={emp.nom_complet} 
                    stroke={`hsl(${idx * 60}, 70%, 50%)`}
                    strokeWidth={2}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Tableau détaillé */}
      <Card>
        <CardContent className="pt-6">
          <h2 className="text-xl font-semibold mb-4">📋 Détail par Employé</h2>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employé</TableHead>
                  <TableHead>Direction</TableHead>
                  <TableHead className="text-right">Semaines suivies</TableHead>
                  <TableHead className="text-right">Total heures</TableHead>
                  <TableHead className="text-right">Moy. / semaine</TableHead>
                  <TableHead className="text-right">Moy. récente (4 sem.)</TableHead>
                  <TableHead className="text-right">Tendance</TableHead>
                  <TableHead className="text-right">Dernier import</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employesFiltres.map((emp) => (
                  <TableRow key={emp.id}>
                    <TableCell className="font-medium">{emp.nom_complet}</TableCell>
                    <TableCell>{emp.direction}</TableCell>
                    <TableCell className="text-right">{emp.semaines.length}</TableCell>
                    <TableCell className="text-right font-semibold">{emp.totalHeures.toFixed(0)}h</TableCell>
                    <TableCell className="text-right">{emp.moyenneSemaine.toFixed(1)}h</TableCell>
                    <TableCell className="text-right">
                      <span className={emp.moyenneRecente > emp.moyenneSemaine ? 'text-green-600 font-semibold' : ''}>
                        {emp.moyenneRecente.toFixed(1)}h
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <span className={getTendanceColor(emp.tendance)}>
                        {getTendanceIcon(emp.tendance)} {emp.tendance > 0 ? '+' : ''}{emp.tendance.toFixed(0)}%
                      </span>
                    </TableCell>
                    <TableCell className="text-right text-sm text-gray-500">
                      {emp.dernierImport ? new Date(emp.dernierImport).toLocaleDateString('fr-CA') : 'N/A'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Détail par semaine pour un employé sélectionné */}
      {employeFiltre !== "tous" && employesFiltres.length === 1 && (
        <Card>
          <CardContent className="pt-6">
            <h2 className="text-xl font-semibold mb-4">
              📅 Détail Hebdomadaire - {employesFiltres[0].nom_complet}
            </h2>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Semaine fiscale</TableHead>
                    <TableHead className="text-right">Heures facturables</TableHead>
                    <TableHead className="text-right">Vs Moyenne</TableHead>
                    <TableHead className="text-right">Vs Cible hebdo</TableHead>
                    <TableHead>Statut</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {employesFiltres[0].semaines.map((sem) => {
                    const cibleHebdo = employesFiltres[0].cible_heures_annuelle / 52;
                    const vsCible = ((sem.heures / cibleHebdo) * 100) - 100;
                    const vsMoyenne = ((sem.heures / employesFiltres[0].moyenneSemaine) * 100) - 100;

                    return (
                      <TableRow key={sem.semaine}>
                        <TableCell className="font-medium">Semaine {sem.semaine}</TableCell>
                        <TableCell className="text-right font-semibold">{sem.heures.toFixed(1)}h</TableCell>
                        <TableCell className={`text-right ${vsMoyenne >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {vsMoyenne > 0 ? '+' : ''}{vsMoyenne.toFixed(0)}%
                        </TableCell>
                        <TableCell className={`text-right ${vsCible >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {vsCible > 0 ? '+' : ''}{vsCible.toFixed(0)}%
                        </TableCell>
                        <TableCell>
                          {vsCible >= 0 ? (
                            <Badge className="bg-green-100 text-green-800">✓ Sur la cible</Badge>
                          ) : vsCible >= -20 ? (
                            <Badge className="bg-yellow-100 text-yellow-800">⚠ Légèrement en-dessous</Badge>
                          ) : (
                            <Badge className="bg-red-100 text-red-800">✗ Sous la cible</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
