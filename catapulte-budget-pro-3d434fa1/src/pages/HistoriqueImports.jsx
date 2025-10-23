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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { CheckCircle, AlertTriangle, XCircle, Upload, Download } from "lucide-react";

export default function HistoriqueImports() {
  const [selectedImport, setSelectedImport] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const { data: importsTimeneye = [] } = useQuery({
    queryKey: ['imports-timeneye'],
    queryFn: () => base44.entities.ImportTimeneye.list('-created_date'),
  });

  // Grouper par date de rapport
  const importsGroupes = useMemo(() => {
    const grouped = {};
    
    importsTimeneye.forEach(imp => {
      const key = imp.date_rapport;
      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(imp);
    });

    return Object.entries(grouped).map(([date, imports]) => ({
      date,
      imports,
      nombreEmployes: imports.length,
      totalHeures: imports.reduce((sum, imp) => sum + (imp.heures_facturables_clients || 0), 0),
      periodeDebut: imports[0]?.periode_debut,
      periodeFin: imports[0]?.periode_fin,
      nombreJours: imports[0]?.nombre_jours_periode,
      statut: imports.some(imp => imp.a_chevauchements || imp.a_trous_temporels) ? 'warning' : 'ok'
    })).sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [importsTimeneye]);

  const getStatusIcon = (statut) => {
    switch (statut) {
      case 'ok':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-yellow-600" />;
      case 'error':
        return <XCircle className="w-5 h-5 text-red-600" />;
      default:
        return null;
    }
  };

  const handleShowDetails = (importGroup) => {
    setSelectedImport(importGroup);
    setDialogOpen(true);
  };

  return (
    <div className="p-6 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <span className="text-4xl">📜</span>
            Historique des Imports Timeneye
          </h1>
          <p className="text-gray-600 mt-1">Visualiser et gérer tous les imports de données</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline">
            <Download className="w-4 h-4 mr-2" />
            Exporter historique
          </Button>
          <Link to={createPageUrl("ImportTimeneye")}>
            <Button className="bg-blue-600 hover:bg-blue-700">
              <Upload className="w-4 h-4 mr-2" />
              Nouvel import
            </Button>
          </Link>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">Total imports</p>
            <p className="text-3xl font-bold">{importsGroupes.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">Imports OK</p>
            <p className="text-3xl font-bold text-green-600">
              {importsGroupes.filter(g => g.statut === 'ok').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">Avec warnings</p>
            <p className="text-3xl font-bold text-yellow-600">
              {importsGroupes.filter(g => g.statut === 'warning').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">Total heures</p>
            <p className="text-3xl font-bold">
              {importsGroupes.reduce((sum, g) => sum + g.totalHeures, 0).toFixed(0)}h
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Imports Table */}
      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[60px]">Statut</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Période couverte</TableHead>
                <TableHead className="text-right">Jours</TableHead>
                <TableHead className="text-right">Employés</TableHead>
                <TableHead className="text-right">Heures</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {importsGroupes.map((group, idx) => (
                <TableRow key={idx}>
                  <TableCell>
                    {getStatusIcon(group.statut)}
                  </TableCell>
                  <TableCell className="font-medium">
                    {new Date(group.date).toLocaleDateString('fr-CA')}
                  </TableCell>
                  <TableCell>
                    {new Date(group.periodeDebut).toLocaleDateString('fr-CA')} → {new Date(group.periodeFin).toLocaleDateString('fr-CA')}
                  </TableCell>
                  <TableCell className="text-right">{group.nombreJours}j</TableCell>
                  <TableCell className="text-right">{group.nombreEmployes}</TableCell>
                  <TableCell className="text-right">{group.totalHeures.toFixed(0)}h</TableCell>
                  <TableCell className="text-right">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handleShowDetails(group)}
                    >
                      Détails
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Details Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>📋 Détails de l'Import - {selectedImport && new Date(selectedImport.date).toLocaleDateString('fr-CA')}</DialogTitle>
            <DialogDescription>
              Informations complètes sur cet import
            </DialogDescription>
          </DialogHeader>
          
          {selectedImport && (
            <div className="space-y-6">
              {/* General Info */}
              <div>
                <h3 className="font-semibold mb-2">INFORMATION GÉNÉRALE</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-gray-600">Date du rapport</p>
                    <p className="font-medium">{new Date(selectedImport.date).toLocaleDateString('fr-CA')}</p>
                  </div>
                  <div>
                    <p className="text-gray-600">Période couverte</p>
                    <p className="font-medium">
                      {new Date(selectedImport.periodeDebut).toLocaleDateString('fr-CA')} → {new Date(selectedImport.periodeFin).toLocaleDateString('fr-CA')}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-600">Nombre de jours</p>
                    <p className="font-medium">{selectedImport.nombreJours} jours</p>
                  </div>
                  <div>
                    <p className="text-gray-600">Employés</p>
                    <p className="font-medium">{selectedImport.nombreEmployes}</p>
                  </div>
                </div>
              </div>

              {/* Data Summary */}
              <div>
                <h3 className="font-semibold mb-2">DONNÉES</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-gray-600">Total heures</p>
                    <p className="font-medium">{selectedImport.totalHeures.toFixed(2)}h</p>
                  </div>
                  <div>
                    <p className="text-gray-600">Moyenne par employé</p>
                    <p className="font-medium">
                      {(selectedImport.totalHeures / selectedImport.nombreEmployes).toFixed(1)}h
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-600">Moyenne par employé par jour</p>
                    <p className="font-medium">
                      {(selectedImport.totalHeures / selectedImport.nombreEmployes / selectedImport.nombreJours).toFixed(1)}h/jour
                    </p>
                  </div>
                </div>
              </div>

              {/* Employees Table */}
              <div>
                <h3 className="font-semibold mb-2">EMPLOYÉS IMPORTÉS</h3>
                <div className="overflow-y-auto max-h-64 border rounded-lg">
                  <Table>
                    <TableHeader className="sticky top-0 bg-white">
                      <TableRow>
                        <TableHead>Employé</TableHead>
                        <TableHead className="text-right">Heures</TableHead>
                        <TableHead className="text-right">Projection annuelle</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {selectedImport.imports.map((imp, idx) => (
                        <TableRow key={idx}>
                          <TableCell>{imp.employe_nom}</TableCell>
                          <TableCell className="text-right">{imp.heures_facturables_clients.toFixed(1)}h</TableCell>
                          <TableCell className="text-right">{imp.projection_annuelle?.toFixed(0) || 'N/A'}h</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>

              {/* Status */}
              <div>
                <h3 className="font-semibold mb-2">STATUT</h3>
                <div className={`p-4 rounded-lg ${
                  selectedImport.statut === 'ok' ? 'bg-green-50' : 'bg-yellow-50'
                }`}>
                  {selectedImport.statut === 'ok' ? (
                    <p className="text-green-800">✅ Import réussi sans erreurs</p>
                  ) : (
                    <p className="text-yellow-800">⚠️ Import réussi avec avertissements</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}