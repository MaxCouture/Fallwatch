import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
  DialogFooter,
} from "@/components/ui/dialog";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceLine } from 'recharts';
import { TrendingUp, TrendingDown, AlertTriangle, Plus, Pencil, Trash2 } from "lucide-react";

export default function Cashflow() {
  const [periodeAffichage, setPeriodeAffichage] = useState("tous");
  const [editDialog, setEditDialog] = useState({ open: false, flux: null });
  const [addDialog, setAddDialog] = useState(false);
  const [formData, setFormData] = useState({});

  const queryClient = useQueryClient();

  const { data: fluxTresorerie = [] } = useQuery({
    queryKey: ['flux-tresorerie'],
    queryFn: () => base44.entities.FluxTresorerie.list('date_semaine'),
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: async (data) => {
      const solde_fin = data.solde_debut + 
        (data.encaissement_ventes || 0) +
        (data.decaissement_paie || 0) +
        (data.decaissement_depenses || 0) +
        (data.decaissement_avances || 0) +
        (data.decaissement_impot_federal || 0) +
        (data.decaissement_impot_provincial || 0) +
        (data.decaissement_tps_tvq || 0);

      return base44.entities.FluxTresorerie.create({
        ...data,
        solde_fin,
        annee_fiscale: "2025-2026"
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['flux-tresorerie'] });
      setAddDialog(false);
      setFormData({});
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const solde_fin = data.solde_debut + 
        (data.encaissement_ventes || 0) +
        (data.decaissement_paie || 0) +
        (data.decaissement_depenses || 0) +
        (data.decaissement_avances || 0) +
        (data.decaissement_impot_federal || 0) +
        (data.decaissement_impot_provincial || 0) +
        (data.decaissement_tps_tvq || 0);

      return base44.entities.FluxTresorerie.update(id, {
        ...data,
        solde_fin
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['flux-tresorerie'] });
      setEditDialog({ open: false, flux: null });
      setFormData({});
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.FluxTresorerie.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['flux-tresorerie'] });
    }
  });

  // Filtrer selon période
  const fluxFiltres = useMemo(() => {
    if (periodeAffichage === "tous") return fluxTresorerie;
    
    const maintenant = new Date();
    const limiteDate = new Date(maintenant);
    
    if (periodeAffichage === "3mois") {
      limiteDate.setMonth(maintenant.getMonth() - 3);
    } else if (periodeAffichage === "6mois") {
      limiteDate.setMonth(maintenant.getMonth() - 6);
    }

    return fluxTresorerie.filter(f => new Date(f.date_semaine) >= limiteDate);
  }, [fluxTresorerie, periodeAffichage]);

  // Statistiques
  const stats = useMemo(() => {
    if (!fluxFiltres.length) return null;

    const dernierSolde = fluxFiltres[fluxFiltres.length - 1]?.solde_fin || 0;
    const premierSolde = fluxFiltres[0]?.solde_debut || 0;
    const variation = dernierSolde - premierSolde;
    const variationPercent = premierSolde !== 0 ? (variation / Math.abs(premierSolde)) * 100 : 0;

    const totalEncaissements = fluxFiltres.reduce((sum, f) => sum + (f.encaissement_ventes || 0), 0);
    const totalDecaissements = fluxFiltres.reduce((sum, f) => 
      sum + (f.decaissement_paie || 0) + (f.decaissement_depenses || 0) + 
      (f.decaissement_avances || 0) + (f.decaissement_impot_federal || 0) + 
      (f.decaissement_impot_provincial || 0) + (f.decaissement_tps_tvq || 0), 0);

    const soldesNegatifs = fluxFiltres.filter(f => f.solde_fin < 0).length;
    const tendance = variation > 0 ? 'positive' : variation < 0 ? 'negative' : 'stable';

    return {
      dernierSolde,
      variation,
      variationPercent,
      totalEncaissements,
      totalDecaissements,
      soldesNegatifs,
      tendance
    };
  }, [fluxFiltres]);

  // Données pour graphique
  const graphiqueData = fluxFiltres.map(f => ({
    date: new Date(f.date_semaine).toLocaleDateString('fr-CA', { month: 'short', day: 'numeric' }),
    solde: f.solde_fin,
    encaissements: f.encaissement_ventes || 0,
    decaissements: Math.abs(
      (f.decaissement_paie || 0) + 
      (f.decaissement_depenses || 0) + 
      (f.decaissement_avances || 0) +
      (f.decaissement_impot_federal || 0) +
      (f.decaissement_impot_provincial || 0) +
      (f.decaissement_tps_tvq || 0)
    )
  }));

  const formatMontant = (montant) => {
    const absValue = Math.abs(montant);
    if (absValue >= 1000) {
      return `${(montant / 1000).toFixed(1)}K$`;
    }
    return `${montant.toFixed(0)}$`;
  };

  const handleOpenEdit = (flux) => {
    setFormData({
      date_semaine: flux.date_semaine,
      solde_debut: flux.solde_debut,
      encaissement_ventes: flux.encaissement_ventes || 0,
      decaissement_paie: flux.decaissement_paie || 0,
      decaissement_depenses: flux.decaissement_depenses || 0,
      decaissement_avances: flux.decaissement_avances || 0,
      decaissement_impot_federal: flux.decaissement_impot_federal || 0,
      decaissement_impot_provincial: flux.decaissement_impot_provincial || 0,
      decaissement_tps_tvq: flux.decaissement_tps_tvq || 0
    });
    setEditDialog({ open: true, flux });
  };

  const handleOpenAdd = () => {
    // Pré-remplir avec le dernier solde de fin comme solde de début
    const dernierFlux = fluxTresorerie[fluxTresorerie.length - 1];
    setFormData({
      date_semaine: "",
      solde_debut: dernierFlux?.solde_fin || 0,
      encaissement_ventes: 0,
      decaissement_paie: 0,
      decaissement_depenses: 0,
      decaissement_avances: 0,
      decaissement_impot_federal: 0,
      decaissement_impot_provincial: 0,
      decaissement_tps_tvq: 0
    });
    setAddDialog(true);
  };

  const handleSave = () => {
    if (editDialog.flux) {
      updateMutation.mutate({ id: editDialog.flux.id, data: formData });
    }
  };

  const handleAdd = () => {
    createMutation.mutate(formData);
  };

  const handleDelete = (id) => {
    if (confirm("Êtes-vous sûr de vouloir supprimer cette semaine?")) {
      deleteMutation.mutate(id);
    }
  };

  const calculateSoldeFin = () => {
    return (formData.solde_debut || 0) + 
      (formData.encaissement_ventes || 0) +
      (formData.decaissement_paie || 0) +
      (formData.decaissement_depenses || 0) +
      (formData.decaissement_avances || 0) +
      (formData.decaissement_impot_federal || 0) +
      (formData.decaissement_impot_provincial || 0) +
      (formData.decaissement_tps_tvq || 0);
  };

  const updateField = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: parseFloat(value) || 0 }));
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <span className="text-4xl">💰</span>
            Flux de Trésorerie (Cashflow)
          </h1>
          <p className="text-gray-600 mt-1">Suivi hebdomadaire des encaissements et décaissements</p>
          {stats && (
            <p className="text-sm text-gray-500 mt-1">
              {fluxFiltres.length} semaines • Solde actuel: {formatMontant(stats.dernierSolde)}
            </p>
          )}
        </div>
        <Button onClick={handleOpenAdd} size="lg" className="bg-blue-600 hover:bg-blue-700">
          <Plus className="w-5 h-5 mr-2" />
          Ajouter une semaine
        </Button>
      </div>

      {/* KPIs */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-gray-600">Solde Actuel</p>
                {stats.tendance === 'positive' ? (
                  <TrendingUp className="w-5 h-5 text-green-500" />
                ) : stats.tendance === 'negative' ? (
                  <TrendingDown className="w-5 h-5 text-red-500" />
                ) : null}
              </div>
              <p className={`text-3xl font-bold ${
                stats.dernierSolde >= 0 ? 'text-green-600' : 'text-red-600'
              }`}>
                {formatMontant(stats.dernierSolde)}
              </p>
              <p className="text-sm text-gray-500 mt-2">
                {stats.variation >= 0 ? '+' : ''}{formatMontant(stats.variation)} (
                {stats.variationPercent > 0 ? '+' : ''}{stats.variationPercent.toFixed(1)}%)
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-gray-600">Total Encaissements</p>
              </div>
              <p className="text-3xl font-bold text-green-600">
                {formatMontant(stats.totalEncaissements)}
              </p>
              <p className="text-sm text-gray-500 mt-2">
                Période affichée
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-gray-600">Total Décaissements</p>
              </div>
              <p className="text-3xl font-bold text-red-600">
                {formatMontant(stats.totalDecaissements)}
              </p>
              <p className="text-sm text-gray-500 mt-2">
                Période affichée
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-gray-600">Alertes</p>
                {stats.soldesNegatifs > 0 && <AlertTriangle className="w-5 h-5 text-yellow-500" />}
              </div>
              <p className={`text-3xl font-bold ${stats.soldesNegatifs > 0 ? 'text-yellow-600' : 'text-green-600'}`}>
                {stats.soldesNegatifs}
              </p>
              <p className="text-sm text-gray-500 mt-2">
                Semaines en négatif
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filtres période */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-3">
            <Button 
              variant={periodeAffichage === "tous" ? "default" : "outline"}
              onClick={() => setPeriodeAffichage("tous")}
            >
              Tout voir
            </Button>
            <Button 
              variant={periodeAffichage === "6mois" ? "default" : "outline"}
              onClick={() => setPeriodeAffichage("6mois")}
            >
              6 derniers mois
            </Button>
            <Button 
              variant={periodeAffichage === "3mois" ? "default" : "outline"}
              onClick={() => setPeriodeAffichage("3mois")}
            >
              3 derniers mois
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Graphiques */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Graphique 1: Évolution solde */}
        <Card>
          <CardHeader>
            <CardTitle>📈 Évolution du Solde</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={graphiqueData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip formatter={(value) => formatMontant(value)} />
                <Legend />
                <ReferenceLine y={0} stroke="#EF4444" strokeDasharray="3 3" label="Seuil 0$" />
                <Line 
                  type="monotone" 
                  dataKey="solde" 
                  stroke="#3B82F6" 
                  strokeWidth={2}
                  name="Solde" 
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Graphique 2: Encaissements vs Décaissements */}
        <Card>
          <CardHeader>
            <CardTitle>💸 Encaissements vs Décaissements</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={graphiqueData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip formatter={(value) => formatMontant(value)} />
                <Legend />
                <Bar dataKey="encaissements" fill="#10B981" name="Encaissements" />
                <Bar dataKey="decaissements" fill="#EF4444" name="Décaissements" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Tableau détaillé */}
      <Card>
        <CardHeader>
          <CardTitle>📋 Détail Hebdomadaire</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[120px]">Date</TableHead>
                  <TableHead className="text-right">Solde Début</TableHead>
                  <TableHead className="text-right">Encaissements</TableHead>
                  <TableHead className="text-right">Paie</TableHead>
                  <TableHead className="text-right">Dépenses</TableHead>
                  <TableHead className="text-right">Avances</TableHead>
                  <TableHead className="text-right">Impôts (Total)</TableHead>
                  <TableHead className="text-right">Solde Fin</TableHead>
                  <TableHead className="text-right w-[120px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {fluxFiltres.map((flux) => {
                  const totalImpots = (flux.decaissement_impot_federal || 0) + 
                                     (flux.decaissement_impot_provincial || 0) + 
                                     (flux.decaissement_tps_tvq || 0);

                  return (
                    <TableRow key={flux.id} className="hover:bg-gray-50">
                      <TableCell className="font-medium">
                        {new Date(flux.date_semaine).toLocaleDateString('fr-CA')}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatMontant(flux.solde_debut)}
                      </TableCell>
                      <TableCell className="text-right text-green-600 font-semibold">
                        +{formatMontant(flux.encaissement_ventes || 0)}
                      </TableCell>
                      <TableCell className="text-right text-red-600">
                        {formatMontant(flux.decaissement_paie || 0)}
                      </TableCell>
                      <TableCell className="text-right text-red-600">
                        {formatMontant(flux.decaissement_depenses || 0)}
                      </TableCell>
                      <TableCell className="text-right text-red-600">
                        {formatMontant(flux.decaissement_avances || 0)}
                      </TableCell>
                      <TableCell className="text-right text-red-600">
                        {formatMontant(totalImpots)}
                      </TableCell>
                      <TableCell className={`text-right font-bold ${
                        flux.solde_fin >= 0 ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {formatMontant(flux.solde_fin)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-2 justify-end">
                          <Button 
                            size="sm" 
                            variant="outline" 
                            onClick={() => handleOpenEdit(flux)}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button 
                            size="sm" 
                            variant="destructive" 
                            onClick={() => handleDelete(flux.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Dialog Modifier */}
      <Dialog open={editDialog.open} onOpenChange={(open) => setEditDialog({ open, flux: null })}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>✏️ Modifier la Semaine</DialogTitle>
            <DialogDescription>
              Modifiez les données du flux de trésorerie pour cette semaine
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Date */}
            <div className="md:col-span-2">
              <label className="text-sm font-semibold text-gray-700 block mb-2">
                📅 Date de la semaine
              </label>
              <Input
                type="date"
                value={formData.date_semaine || ''}
                onChange={(e) => setFormData({...formData, date_semaine: e.target.value})}
                className="text-lg"
              />
            </div>

            {/* Solde début */}
            <div className="md:col-span-2">
              <label className="text-sm font-semibold text-gray-700 block mb-2">
                💵 Solde de début
              </label>
              <Input
                type="number"
                step="0.01"
                value={formData.solde_debut || 0}
                onChange={(e) => updateField('solde_debut', e.target.value)}
                className="text-lg"
              />
            </div>

            {/* Encaissements */}
            <div className="md:col-span-2 p-4 bg-green-50 rounded-lg">
              <label className="text-sm font-semibold text-green-800 block mb-2">
                ✅ Encaissement des ventes
              </label>
              <Input
                type="number"
                step="0.01"
                value={formData.encaissement_ventes || 0}
                onChange={(e) => updateField('encaissement_ventes', e.target.value)}
                className="text-lg border-green-300"
              />
            </div>

            {/* Décaissements */}
            <div className="md:col-span-2 p-4 bg-red-50 rounded-lg space-y-4">
              <h3 className="font-semibold text-red-800 mb-3">❌ Décaissements</h3>
              
              <div>
                <label className="text-sm font-medium text-red-700 block mb-2">
                  👥 Paie
                </label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.decaissement_paie || 0}
                  onChange={(e) => updateField('decaissement_paie', e.target.value)}
                  className="border-red-300"
                  placeholder="Entrer un nombre négatif (ex: -10000)"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-red-700 block mb-2">
                  💼 Dépenses générales
                </label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.decaissement_depenses || 0}
                  onChange={(e) => updateField('decaissement_depenses', e.target.value)}
                  className="border-red-300"
                  placeholder="Entrer un nombre négatif (ex: -5000)"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-red-700 block mb-2">
                  💰 Avances aux actionnaires
                </label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.decaissement_avances || 0}
                  onChange={(e) => updateField('decaissement_avances', e.target.value)}
                  className="border-red-300"
                  placeholder="Entrer un nombre négatif (ex: -1500)"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="text-sm font-medium text-red-700 block mb-2">
                    🇨🇦 Impôt fédéral
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.decaissement_impot_federal || 0}
                    onChange={(e) => updateField('decaissement_impot_federal', e.target.value)}
                    className="border-red-300"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-red-700 block mb-2">
                    🏛️ Impôt provincial
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.decaissement_impot_provincial || 0}
                    onChange={(e) => updateField('decaissement_impot_provincial', e.target.value)}
                    className="border-red-300"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-red-700 block mb-2">
                    📊 TPS-TVQ
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.decaissement_tps_tvq || 0}
                    onChange={(e) => updateField('decaissement_tps_tvq', e.target.value)}
                    className="border-red-300"
                  />
                </div>
              </div>
            </div>

            {/* Solde fin calculé */}
            <div className="md:col-span-2 p-4 bg-blue-50 rounded-lg">
              <label className="text-sm font-semibold text-blue-800 block mb-2">
                🎯 Solde de fin (calculé automatiquement)
              </label>
              <div className={`text-3xl font-bold ${
                calculateSoldeFin() >= 0 ? 'text-green-600' : 'text-red-600'
              }`}>
                {formatMontant(calculateSoldeFin())}
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button 
              variant="outline" 
              onClick={() => setEditDialog({ open: false, flux: null })}
            >
              Annuler
            </Button>
            <Button 
              onClick={handleSave}
              className="bg-blue-600 hover:bg-blue-700"
            >
              💾 Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Ajouter */}
      <Dialog open={addDialog} onOpenChange={setAddDialog}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>➕ Ajouter une Nouvelle Semaine</DialogTitle>
            <DialogDescription>
              Entrez les détails du flux de trésorerie pour cette nouvelle semaine
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Date */}
            <div className="md:col-span-2">
              <label className="text-sm font-semibold text-gray-700 block mb-2">
                📅 Date de la semaine
              </label>
              <Input
                type="date"
                value={formData.date_semaine || ''}
                onChange={(e) => setFormData({...formData, date_semaine: e.target.value})}
                className="text-lg"
              />
            </div>

            {/* Solde début */}
            <div className="md:col-span-2">
              <label className="text-sm font-semibold text-gray-700 block mb-2">
                💵 Solde de début
              </label>
              <Input
                type="number"
                step="0.01"
                value={formData.solde_debut || 0}
                onChange={(e) => updateField('solde_debut', e.target.value)}
                className="text-lg"
              />
              <p className="text-xs text-gray-500 mt-1">
                Par défaut: solde de fin de la semaine précédente
              </p>
            </div>

            {/* Encaissements */}
            <div className="md:col-span-2 p-4 bg-green-50 rounded-lg">
              <label className="text-sm font-semibold text-green-800 block mb-2">
                ✅ Encaissement des ventes
              </label>
              <Input
                type="number"
                step="0.01"
                value={formData.encaissement_ventes || 0}
                onChange={(e) => updateField('encaissement_ventes', e.target.value)}
                className="text-lg border-green-300"
              />
            </div>

            {/* Décaissements */}
            <div className="md:col-span-2 p-4 bg-red-50 rounded-lg space-y-4">
              <h3 className="font-semibold text-red-800 mb-3">❌ Décaissements</h3>
              
              <div>
                <label className="text-sm font-medium text-red-700 block mb-2">
                  👥 Paie
                </label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.decaissement_paie || 0}
                  onChange={(e) => updateField('decaissement_paie', e.target.value)}
                  className="border-red-300"
                  placeholder="Entrer un nombre négatif (ex: -10000)"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-red-700 block mb-2">
                  💼 Dépenses générales
                </label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.decaissement_depenses || 0}
                  onChange={(e) => updateField('decaissement_depenses', e.target.value)}
                  className="border-red-300"
                  placeholder="Entrer un nombre négatif (ex: -5000)"
                />
              </div>

              <div>
                <label className="text-sm font-medium text-red-700 block mb-2">
                  💰 Avances aux actionnaires
                </label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.decaissement_avances || 0}
                  onChange={(e) => updateField('decaissement_avances', e.target.value)}
                  className="border-red-300"
                  placeholder="Entrer un nombre négatif (ex: -1500)"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="text-sm font-medium text-red-700 block mb-2">
                    🇨🇦 Impôt fédéral
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.decaissement_impot_federal || 0}
                    onChange={(e) => updateField('decaissement_impot_federal', e.target.value)}
                    className="border-red-300"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-red-700 block mb-2">
                    🏛️ Impôt provincial
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.decaissement_impot_provincial || 0}
                    onChange={(e) => updateField('decaissement_impot_provincial', e.target.value)}
                    className="border-red-300"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-red-700 block mb-2">
                    📊 TPS-TVQ
                  </label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.decaissement_tps_tvq || 0}
                    onChange={(e) => updateField('decaissement_tps_tvq', e.target.value)}
                    className="border-red-300"
                  />
                </div>
              </div>
            </div>

            {/* Solde fin calculé */}
            <div className="md:col-span-2 p-4 bg-blue-50 rounded-lg">
              <label className="text-sm font-semibold text-blue-800 block mb-2">
                🎯 Solde de fin (calculé automatiquement)
              </label>
              <div className={`text-3xl font-bold ${
                calculateSoldeFin() >= 0 ? 'text-green-600' : 'text-red-600'
              }`}>
                {formatMontant(calculateSoldeFin())}
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button 
              variant="outline" 
              onClick={() => setAddDialog(false)}
            >
              Annuler
            </Button>
            <Button 
              onClick={handleAdd}
              disabled={!formData.date_semaine}
              className="bg-blue-600 hover:bg-blue-700"
            >
              ➕ Ajouter
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}