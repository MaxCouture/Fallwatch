
import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { CheckCircle } from "lucide-react";

import FileUpload from "../components/import/FileUpload";
import DataPreview from "../components/import/DataPreview";

export default function ImportTimeneye() {
  const [step, setStep] = useState(1); // 1: Upload, 2: Preview, 3: Success
  const [rawData, setRawData] = useState(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const { data: employes = [] } = useQuery({
    queryKey: ['employes'],
    queryFn: () => base44.entities.Employé.list(),
  });

  const importMutation = useMutation({
    mutationFn: async (mappedData) => {
      const today = new Date();
      const dateRapport = today.toISOString().split('T')[0];
      
      // Calculer l'année fiscale
      const month = today.getMonth() + 1; // 1-12
      const year = today.getFullYear();
      const anneeFiscale = month >= 10 
        ? `${year}-${year + 1}` 
        : `${year - 1}-${year}`;

      // Calculer semaine et mois fiscal
      const debutAnneeFiscale = new Date(month >= 10 ? year : year - 1, 9, 1); // 1er octobre
      const joursEcoules = Math.floor((today - debutAnneeFiscale) / (1000 * 60 * 60 * 24));
      const semaineFiscale = Math.min(Math.ceil(joursEcoules / 7), 52);
      const moisFiscal = month >= 10 ? month - 9 : month + 3;

      // Calculer la période couverte (par défaut: 6 dernières semaines)
      const periodeFin = today;
      const periodeDebut = new Date(today);
      periodeDebut.setDate(periodeDebut.getDate() - 42); // 6 semaines

      const nombreJoursPeriode = 42;

      // Créer les enregistrements - SIMPLIFIÉ
      const records = mappedData.map(row => ({
        date_rapport: dateRapport,
        employe_id: row.employe.id,
        employe_nom: row.employe.nom_complet,
        heures_totales: row.heures_totales,
        periode_debut: periodeDebut.toISOString().split('T')[0],
        periode_fin: periodeFin.toISOString().split('T')[0],
        nombre_jours_periode: nombreJoursPeriode,
        heures_moyennes_jour: row.heures_totales / nombreJoursPeriode,
        heures_moyennes_semaine: (row.heures_totales / nombreJoursPeriode) * 7,
        projection_annuelle: ((row.heures_totales / nombreJoursPeriode) * 7) * 52,
        semaine_fiscale: semaineFiscale,
        mois_fiscal: moisFiscal,
        annee_fiscale: anneeFiscale,
        fichier_source: fileName
      }));

      // Import en batch
      await base44.entities.ImportTimeneye.bulkCreate(records);

      return { count: records.length };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['imports-timeneye'] });
      queryClient.invalidateQueries({ queryKey: ['employes'] });
      setStep(3);
    },
    onError: (error) => {
      setError(`Erreur lors de l'import: ${error.message}`);
    }
  });

  const handleFileProcessed = (data, filename) => {
    setRawData(data);
    setFileName(filename);
    setStep(2);
    setError('');
  };

  const handleError = (message) => {
    setError(message);
  };

  const handleConfirm = (mappedData) => {
    importMutation.mutate(mappedData);
  };

  const handleCancel = () => {
    setStep(1);
    setRawData(null);
    setError('');
  };

  const handleGoToDashboard = () => {
    navigate(createPageUrl("Dashboard"));
  };

  return (
    <div className="p-6 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <span className="text-4xl">📥</span>
            Import Timeneye
          </h1>
          <p className="text-gray-600 mt-1">
            Étape {step} sur 3 - {
              step === 1 ? 'Upload du fichier (CSV, Excel ou PDF)' :
              step === 2 ? 'Validation des données' :
              'Import terminé'
            }
          </p>
        </div>
      </div>

      {/* Messages d'erreur */}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Étape 1: Upload */}
      {step === 1 && (
        <FileUpload 
          onFileProcessed={handleFileProcessed}
          onError={handleError}
        />
      )}

      {/* Étape 2: Preview et validation */}
      {step === 2 && (
        <DataPreview
          data={rawData}
          employes={employes}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
        />
      )}

      {/* Étape 3: Succès */}
      {step === 3 && (
        <div className="flex flex-col items-center justify-center py-12">
          <CheckCircle className="w-24 h-24 text-green-600 mb-6" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">✅ Import réussi!</h2>
          <p className="text-gray-600 mb-4">
            Les données ont été importées avec succès.
          </p>
          <div className="bg-green-50 p-4 rounded-lg mb-6">
            <p className="text-sm text-green-800">
              • Fichier: {fileName}
            </p>
            <p className="text-sm text-green-800">
              • Tous les tableaux de bord ont été mis à jour
            </p>
          </div>
          <Button onClick={handleGoToDashboard} size="lg">
            Retour au Dashboard
          </Button>
        </div>
      )}
    </div>
  );
}
