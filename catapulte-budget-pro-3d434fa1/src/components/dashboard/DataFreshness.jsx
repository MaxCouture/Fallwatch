import React from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Clock, AlertTriangle, CheckCircle, Upload } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function DataFreshness({ dernierImport, employesObsoletes }) {
  if (!dernierImport) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          <div className="flex items-center justify-between">
            <span>Aucune donnée importée. Veuillez importer un rapport Timeneye.</span>
            <Link to={createPageUrl("ImportTimeneye")}>
              <Button size="sm">
                <Upload className="w-4 h-4 mr-2" />
                Importer maintenant
              </Button>
            </Link>
          </div>
        </AlertDescription>
      </Alert>
    );
  }

  const now = new Date();
  const dateDernierImport = new Date(dernierImport.periode_fin);
  const joursDepuis = Math.floor((now - dateDernierImport) / (1000 * 60 * 60 * 24));

  const getFreshnessStatus = () => {
    if (joursDepuis <= 1) return { icon: CheckCircle, color: 'text-green-600', bg: 'bg-green-50', label: '🟢 Données à jour' };
    if (joursDepuis <= 7) return { icon: Clock, color: 'text-yellow-600', bg: 'bg-yellow-50', label: `🟡 Données de ${joursDepuis} jour${joursDepuis > 1 ? 's' : ''}` };
    if (joursDepuis <= 30) return { icon: AlertTriangle, color: 'text-orange-600', bg: 'bg-orange-50', label: `🟠 Données datant de ${joursDepuis} jours - Import recommandé` };
    return { icon: AlertTriangle, color: 'text-red-600', bg: 'bg-red-50', label: `🔴 Données obsolètes (${joursDepuis} jours) - Import urgent requis` };
  };

  const status = getFreshnessStatus();
  const StatusIcon = status.icon;

  return (
    <Card className={status.bg}>
      <CardContent className="pt-6">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <StatusIcon className={`w-5 h-5 ${status.color}`} />
              <Badge className={status.bg}>
                {status.label}
              </Badge>
            </div>
            <div className="space-y-1 text-sm text-gray-600">
              <p>📅 Données actuelles au: <span className="font-semibold">{new Date(dernierImport.periode_fin).toLocaleDateString('fr-CA')}</span></p>
              <p>🕐 Dernière mise à jour: <span className="font-semibold">Il y a {joursDepuis} jour{joursDepuis > 1 ? 's' : ''}</span></p>
              <p>📊 Basé sur: <span className="font-semibold">{dernierImport.nombre_jours_periode} jours de données</span></p>
            </div>

            {employesObsoletes && employesObsoletes.length > 0 && (
              <Alert className="mt-4 border-yellow-500 bg-yellow-50">
                <AlertTriangle className="h-4 w-4 text-yellow-600" />
                <AlertDescription className="text-yellow-800">
                  ⚠️ Attention: Données de {employesObsoletes.length} employé{employesObsoletes.length > 1 ? 's' : ''} datent de plus de 7 jours
                </AlertDescription>
              </Alert>
            )}
          </div>

          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
              <span className="mr-1">🔄</span>
              Rafraîchir
            </Button>
            <Link to={createPageUrl("ImportTimeneye")}>
              <Button size="sm" className="bg-blue-600 hover:bg-blue-700">
                <Upload className="w-4 h-4 mr-2" />
                Importer
              </Button>
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}