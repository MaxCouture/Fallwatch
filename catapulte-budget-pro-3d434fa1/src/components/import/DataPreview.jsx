import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { CheckCircle, AlertTriangle, XCircle } from "lucide-react";

export default function DataPreview({ data, employes, onConfirm, onCancel }) {
  const [mappings, setMappings] = useState({});

  const validation = useMemo(() => {
    if (!data || !employes) return null;

    const results = data.map(row => {
      // Recherche employé par nom exact
      let employe = employes.find(e => 
        e.nom_complet.toLowerCase() === row.nom_employe.toLowerCase()
      );

      // Si pas trouvé, chercher par similarité
      if (!employe) {
        const similar = employes.filter(e => {
          const nom = e.nom_complet.toLowerCase();
          const search = row.nom_employe.toLowerCase();
          return nom.includes(search) || search.includes(nom);
        });
        
        if (similar.length === 1) {
          employe = similar[0];
        }
      }

      // Validation heures - SIMPLIFIÉ
      const heuresTotales = parseFloat(row.heures_totales) || 0;
      const heuresValid = heuresTotales > 0;

      return {
        nom_employe: row.nom_employe,
        heures_totales: heuresTotales,
        employe,
        status: employe ? (heuresValid ? 'ok' : 'error') : 'warning',
        heuresValid,
        message: !employe ? 'Employé non reconnu' :
                !heuresValid ? 'Heures invalides (doit être > 0)' :
                'Valide'
      };
    });

    const stats = {
      total: results.length,
      ok: results.filter(r => r.status === 'ok').length,
      warning: results.filter(r => r.status === 'warning').length,
      error: results.filter(r => r.status === 'error').length,
      totalHeures: results.reduce((sum, r) => sum + r.heures_totales, 0)
    };

    return { results, stats };
  }, [data, employes]);

  const handleMapping = (rowIndex, employeId) => {
    setMappings(prev => ({
      ...prev,
      [rowIndex]: employeId
    }));
  };

  const handleConfirm = () => {
    // Appliquer les mappings
    const mappedData = validation.results.map((row, idx) => {
      let finalEmploye = row.employe;
      
      if (mappings[idx]) {
        finalEmploye = employes.find(e => e.id === mappings[idx]);
      }

      return { 
        employe: finalEmploye,
        heures_totales: row.heures_totales
      };
    });

    // Vérifier qu'il n'y a plus d'erreurs bloquantes
    const hasErrors = mappedData.some(row => 
      !row.employe || !row.heures_totales || row.heures_totales <= 0
    );

    if (hasErrors) {
      const problemes = mappedData
        .map((row, idx) => {
          if (!row.employe) return `Ligne ${idx + 1}: Employé non associé (${validation.results[idx].nom_employe})`;
          if (!row.heures_totales || row.heures_totales <= 0) return `Ligne ${idx + 1}: Heures invalides (${validation.results[idx].nom_employe})`;
          return null;
        })
        .filter(Boolean);
      
      alert(`Problèmes détectés:\n\n${problemes.join('\n')}\n\nVeuillez corriger ces erreurs avant de continuer.`);
      return;
    }

    onConfirm(mappedData);
  };

  if (!validation) return null;

  const { results, stats } = validation;
  
  const hasUnresolvedErrors = results.some(r => r.status === 'error');
  const hasWarnings = results.some(r => r.status === 'warning');
  
  const allWarningsMapped = results.every((row, idx) => {
    if (row.status === 'warning') {
      return mappings[idx] !== undefined && employes.some(e => e.id === mappings[idx]);
    }
    return true;
  });
  
  const canProceed = !hasUnresolvedErrors && (!hasWarnings || allWarningsMapped);

  return (
    <Card>
      <CardHeader>
        <CardTitle>📋 Prévisualisation et Validation</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Statistiques */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-3 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600">Total employés</p>
            <p className="text-2xl font-bold">{stats.total}</p>
          </div>
          <div className="p-3 bg-green-50 rounded-lg">
            <p className="text-sm text-green-600">Reconnus</p>
            <p className="text-2xl font-bold text-green-700">{stats.ok}</p>
          </div>
          <div className="p-3 bg-yellow-50 rounded-lg">
            <p className="text-sm text-yellow-600">À vérifier</p>
            <p className="text-2xl font-bold text-yellow-700">{stats.warning}</p>
          </div>
          <div className="p-3 bg-blue-50 rounded-lg">
            <p className="text-sm text-blue-600">Total heures</p>
            <p className="text-2xl font-bold text-blue-700">{stats.totalHeures.toFixed(0)}h</p>
          </div>
        </div>

        {/* Statut validation */}
        {stats.error > 0 && (
          <Alert variant="destructive">
            <XCircle className="h-4 w-4" />
            <AlertDescription>
              {stats.error} erreur(s) bloquante(s) - Heures invalides ou nulles détectées.
            </AlertDescription>
          </Alert>
        )}

        {stats.warning > 0 && !allWarningsMapped && (
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              {stats.warning} employé(s) non reconnu(s). Associez-les manuellement ci-dessous.
            </AlertDescription>
          </Alert>
        )}

        {canProceed && (
          <Alert>
            <CheckCircle className="h-4 w-4" />
            <AlertDescription>
              ✅ Toutes les données sont valides. Vous pouvez procéder à l'import.
            </AlertDescription>
          </Alert>
        )}

        {/* Tableau de validation */}
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Statut</TableHead>
                <TableHead>Nom employé</TableHead>
                <TableHead>Employé reconnu</TableHead>
                <TableHead className="text-right">Heures totales</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {results.map((row, idx) => (
                <TableRow key={idx} className={
                  row.status === 'error' ? 'bg-red-50' :
                  row.status === 'warning' ? 'bg-yellow-50' :
                  'bg-green-50'
                }>
                  <TableCell>
                    {row.status === 'ok' && <CheckCircle className="w-5 h-5 text-green-600" />}
                    {row.status === 'warning' && <AlertTriangle className="w-5 h-5 text-yellow-600" />}
                    {row.status === 'error' && <XCircle className="w-5 h-5 text-red-600" />}
                  </TableCell>
                  <TableCell className="font-medium">{row.nom_employe}</TableCell>
                  <TableCell>
                    {(mappings[idx] ? employes.find(e => e.id === mappings[idx]) : row.employe) ? (
                      <span className="text-green-700">
                        {(mappings[idx] ? employes.find(e => e.id === mappings[idx])?.nom_complet : row.employe?.nom_complet)}
                      </span>
                    ) : (
                      <span className="text-red-700">Non trouvé</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    {row.heures_totales.toFixed(1)}h
                  </TableCell>
                  <TableCell>
                    {row.status === 'warning' && (
                      <Select 
                        value={mappings[idx] || ""} 
                        onValueChange={(value) => handleMapping(idx, value)}
                      >
                        <SelectTrigger className="w-[200px]">
                          <SelectValue placeholder="Associer à..." />
                        </SelectTrigger>
                        <SelectContent>
                          {employes.map(emp => (
                            <SelectItem key={emp.id} value={emp.id}>
                              {emp.nom_complet}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    {row.status === 'ok' && (
                      <span className="text-sm text-gray-500">✓ Correct</span>
                    )}
                    {row.status === 'error' && (
                      <span className="text-sm text-red-600">{row.message}</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t">
          <Button variant="outline" onClick={onCancel}>
            Annuler
          </Button>
          <Button 
            onClick={handleConfirm}
            disabled={!canProceed}
          >
            {hasWarnings && !allWarningsMapped 
              ? 'Associez tous les employés pour continuer' 
              : 'Confirmer et importer'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}