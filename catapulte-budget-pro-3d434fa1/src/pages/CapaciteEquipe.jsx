import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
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

export default function CapaciteEquipe() {
  const [equipeFiltre, setEquipeFiltre] = useState("toutes");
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

  const [annee, mois] = moisSelectionne.split('-').map(Number);
  const cibleMensuelle = 1300 / 12; // ~108h par mois

  // Calculs par équipe
  const equipes = ["Affaires publiques", "Admin", "Analyste", "Graphisme", "Web"];
  
  const dataParEquipe = useMemo(() => {
    return equipes.map(equipe => {
      const employesEquipe = employes.filter(e => e.direction === equipe && e.statut === "Actif");
      const capaciteTotale = employesEquipe.length * cibleMensuelle;

      // Heures travaillées ce mois
      const heuresMois = importsTimeneye
        .filter(imp => {
          const emp = employes.find(e => e.id === imp.employe_id);
          if (!emp || emp.direction !== equipe) return false;
          const dateFin = new Date(imp.periode_fin);
          return dateFin.getFullYear() === annee && (dateFin.getMonth() + 1) === mois;
        })
        .reduce((sum, imp) => sum + (imp.heures_facturables_clients || 0), 0);

      const tauxUtilisation = capaciteTotale > 0 ? (heuresMois / capaciteTotale) * 100 : 0;
      
      // Taux moyen de l'équipe
      const tauxMoyen = employesEquipe.length > 0
        ? employesEquipe.reduce((sum, e) => sum + e.taux_horaire_individuel, 0) / employesEquipe.length
        : 0;

      const revenusProjectes = heuresMois * tauxMoyen;

      return {
        equipe,
        nbEmployes: employesEquipe.length,
        capaciteTotale,
        heuresMois,
        tauxUtilisation,
        tauxMoyen,
        revenusProjectes
      };
    });
  }, [employes, importsTimeneye, annee, mois]);

  // Détail par employé
  const employesDetailles = useMemo(() => {
    if (!employes.length || !importsTimeneye.length) return [];

    return employes
      .filter(emp => {
        if (emp.statut !== "Actif") return false;
        if (equipeFiltre !== "toutes" && emp.direction !== equipeFiltre) return false;
        return true;
      })
      .map(emp => {
        // Heures ce mois
        const heuresMois = importsTimeneye
          .filter(imp => {
            if (imp.employe_id !== emp.id) return false;
            const dateFin = new Date(imp.periode_fin);
            return dateFin.getFullYear() === annee && (dateFin.getMonth() + 1) === mois;
          })
          .reduce((sum, imp) => sum + (imp.heures_facturables_clients || 0), 0);

        // Heures année
        const heuresAnnee = importsTimeneye
          .filter(imp => imp.employe_id === emp.id && imp.annee_fiscale === "2025-2026")
          .reduce((sum, imp) => sum + (imp.heures_facturables_clients || 0), 0);

        const progressionAnnuelle = (heuresAnnee / emp.cible_heures_annuelle) * 100;
        const progressionMensuelle = (heuresMois / cibleMensuelle) * 100;

        return {
          ...emp,
          heuresMois,
          heuresAnnee,
          progressionMensuelle,
          progressionAnnuelle
        };
      });
  }, [employes, importsTimeneye, equipeFiltre, annee, mois]);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <span className="text-4xl">⚡</span>
            Capacité et Heures par Équipe
          </h1>
          <p className="text-gray-600 mt-1">Vue d'ensemble de l'utilisation de la capacité</p>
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
          </div>
        </CardContent>
      </Card>

      {/* Vue par équipe */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {dataParEquipe.map((eq) => (
          <Card key={eq.equipe}>
            <CardContent className="pt-6">
              <h3 className="font-semibold text-lg mb-4">{eq.equipe}</h3>
              
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">Utilisation capacité</span>
                    <span className="font-semibold">{eq.tauxUtilisation.toFixed(0)}%</span>
                  </div>
                  <Progress value={Math.min(eq.tauxUtilisation, 100)} className="h-2" />
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-gray-500">Employés</p>
                    <p className="font-semibold text-lg">{eq.nbEmployes}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Capacité totale</p>
                    <p className="font-semibold text-lg">{eq.capaciteTotale.toFixed(0)}h</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Heures travaillées</p>
                    <p className="font-semibold text-lg">{eq.heuresMois.toFixed(0)}h</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Revenus projetés</p>
                    <p className="font-semibold text-lg">{(eq.revenusProjectes / 1000).toFixed(0)}K$</p>
                  </div>
                </div>

                <Badge className={
                  eq.tauxUtilisation >= 75 && eq.tauxUtilisation <= 90 ? 'bg-green-100 text-green-800' :
                  eq.tauxUtilisation > 95 ? 'bg-red-100 text-red-800' :
                  'bg-yellow-100 text-yellow-800'
                }>
                  {eq.tauxUtilisation >= 75 && eq.tauxUtilisation <= 90 ? 'Optimal' :
                   eq.tauxUtilisation > 95 ? 'Saturé' :
                   'Sous-utilisé'}
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Détail par employé */}
      <Card>
        <CardContent className="pt-6">
          <h2 className="text-xl font-semibold mb-4">Détail par Employé</h2>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Équipe</TableHead>
                  <TableHead className="text-right">Heures mois</TableHead>
                  <TableHead className="text-right">% Cible mensuelle</TableHead>
                  <TableHead className="text-right">Heures année</TableHead>
                  <TableHead className="text-right">% Progression annuelle</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employesDetailles.map((emp) => (
                  <TableRow key={emp.id}>
                    <TableCell className="font-medium">{emp.nom_complet}</TableCell>
                    <TableCell>{emp.direction}</TableCell>
                    <TableCell className="text-right font-semibold">{emp.heuresMois.toFixed(1)}h</TableCell>
                    <TableCell className="text-right">
                      <Badge className={
                        emp.progressionMensuelle >= 90 ? 'bg-green-100 text-green-800' :
                        emp.progressionMensuelle >= 70 ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }>
                        {emp.progressionMensuelle.toFixed(0)}%
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold">{emp.heuresAnnee.toFixed(0)}h</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Progress value={Math.min(emp.progressionAnnuelle, 100)} className="w-20 h-2" />
                        <span className="font-semibold">{emp.progressionAnnuelle.toFixed(0)}%</span>
                      </div>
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