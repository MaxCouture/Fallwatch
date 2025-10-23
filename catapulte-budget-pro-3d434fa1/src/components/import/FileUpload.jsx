import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, FileText, AlertCircle } from "lucide-react";

export default function FileUpload({ onFileProcessed, onError }) {
  const [file, setFile] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleFile = async (selectedFile) => {
    // Validation du fichier - CORRECTION
    if (!selectedFile || !selectedFile.name) {
      onError("Fichier invalide");
      return;
    }

    const validTypes = [
      'text/csv', 
      'application/vnd.ms-excel', 
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/pdf'
    ];
    const maxSize = 10 * 1024 * 1024; // 10 MB

    const fileName = selectedFile.name || '';
    const fileType = selectedFile.type || '';

    if (!validTypes.includes(fileType) && !fileName.match(/\.(csv|xlsx|xls|pdf)$/i)) {
      onError("Format de fichier invalide. Formats acceptés: CSV, Excel (.xlsx, .xls), PDF");
      return;
    }

    if (selectedFile.size > maxSize) {
      onError("Fichier trop volumineux. Taille maximale: 10 MB");
      return;
    }

    setFile(selectedFile);
    setProcessing(true);

    try {
      // Upload du fichier
      const { file_url } = await base44.integrations.Core.UploadFile({ file: selectedFile });

      // Schéma JSON pour l'extraction
      const jsonSchema = {
        type: "object",
        properties: {
          employes: {
            type: "array",
            description: "Liste des employés avec leurs heures totales travaillées",
            items: {
              type: "object",
              properties: {
                nom_employe: { 
                  type: "string",
                  description: "Nom complet de l'employé ou nom d'utilisateur"
                },
                heures_totales: { 
                  type: "number",
                  description: "Total des heures travaillées, convertir format HH:MM en nombre décimal si nécessaire"
                }
              },
              required: ["nom_employe", "heures_totales"]
            }
          }
        },
        required: ["employes"]
      };

      // Extraction des données avec l'IA
      const result = await base44.integrations.Core.ExtractDataFromUploadedFile({
        file_url,
        json_schema: jsonSchema
      });

      if (result.status === "success") {
        // Extraire le tableau d'employés
        const employesData = result.output?.employes || result.output;
        
        // Validation des données extraites
        if (!employesData || !Array.isArray(employesData) || employesData.length === 0) {
          onError("Aucune donnée trouvée dans le fichier. Vérifiez que le fichier contient bien les données Timeneye.");
          setProcessing(false);
          return;
        }

        // Valider que chaque employé a les données requises
        const dataValide = employesData.every(emp => 
          emp.nom_employe && 
          typeof emp.heures_totales === 'number' && 
          emp.heures_totales >= 0
        );

        if (!dataValide) {
          onError("Certaines données sont invalides dans le fichier.");
          setProcessing(false);
          return;
        }

        // Passer les données au parent
        onFileProcessed(employesData, fileName);
        setProcessing(false);
      } else {
        onError(result.details || "Erreur lors de l'extraction des données");
        setProcessing(false);
      }

    } catch (error) {
      console.error("Erreur lors du traitement:", error);
      onError(`Erreur lors du traitement du fichier: ${error.message}`);
      setProcessing(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="w-5 h-5" />
          Étape 1: Upload du fichier Timeneye
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div
          className={`relative border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
            dragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-gray-400'
          } ${processing ? 'opacity-50 pointer-events-none' : ''}`}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
        >
          <input
            type="file"
            id="file-upload"
            className="hidden"
            accept=".csv,.xlsx,.xls,.pdf"
            onChange={handleChange}
            disabled={processing}
          />
          
          {!file && !processing && (
            <label htmlFor="file-upload" className="cursor-pointer">
              <FileText className="w-16 h-16 mx-auto mb-4 text-gray-400" />
              <p className="text-lg font-semibold text-gray-700 mb-2">
                Glissez-déposez votre fichier Timeneye ici
              </p>
              <p className="text-sm text-gray-500 mb-4">
                ou cliquez pour sélectionner
              </p>
              <p className="text-xs text-gray-400">
                Formats acceptés: CSV, Excel (.xlsx, .xls), PDF • Max 10 MB
              </p>
            </label>
          )}

          {processing && (
            <div className="space-y-4">
              <div className="w-16 h-16 mx-auto border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-lg font-semibold text-gray-700">
                Traitement du fichier en cours...
              </p>
              <p className="text-sm text-gray-500">
                L'IA extrait les données du fichier
              </p>
            </div>
          )}

          {file && !processing && (
            <div className="space-y-4">
              <FileText className="w-16 h-16 mx-auto text-green-500" />
              <p className="text-lg font-semibold text-gray-700">
                Fichier uploadé: {file.name}
              </p>
            </div>
          )}
        </div>

        <div className="mt-6 p-4 bg-blue-50 rounded-lg">
          <div className="flex gap-3">
            <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-blue-800">
              <p className="font-semibold mb-1">Format attendu:</p>
              <ul className="list-disc list-inside space-y-1">
                <li>Colonne avec nom des employés</li>
                <li>Colonne avec heures totales travaillées</li>
                <li>Une ligne par employé</li>
              </ul>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}