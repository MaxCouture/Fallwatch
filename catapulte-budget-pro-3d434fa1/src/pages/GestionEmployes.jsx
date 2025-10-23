
import React, { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";

export default function GestionEmployes() {
  const [recherche, setRecherche] = useState("");
  const [directionFiltre, setDirectionFiltre] = useState("toutes");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [employeEnEdition, setEmployeEnEdition] = useState(null);
  const [formData, setFormData] = useState({
    nom_complet: "",
    direction: "Affaires publiques",
    secteur_activite: "Municipal",
    poste_titre: "",
    salaire_annuel: "",
    charges_sociales_pourcentage: "16",
    heures_semaine: "35",
    taux_horaire_individuel: "",
    cible_heures_annuelle: "1300",
    statut: "Actif"
  });

  const queryClient = useQueryClient();

  const { data: employes = [] } = useQuery({
    queryKey: ['employes'],
    queryFn: () => base44.entities.Employé.list(),
  });

  // Calculer les coûts réels pour chaque employé
  const employesAvecCouts = useMemo(() => {
    return employes.map(emp => {
      const chargesSociales = emp.charges_sociales_pourcentage || 16;
      const heuresSemaine = emp.heures_semaine || 35;
      
      const coutReelAnnuel = emp.salaire_annuel * (1 + chargesSociales / 100);
      const heuresAnnuelles = heuresSemaine * 52;
      const coutHoraireReel = heuresAnnuelles > 0 ? coutReelAnnuel / heuresAnnuelles : 0;
      
      return {
        ...emp,
        coutReelAnnuel,
        heuresAnnuelles,
        coutHoraireReel
      };
    });
  }, [employes]);

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Employé.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employes'] });
      setDialogOpen(false);
      resetForm();
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Employé.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employes'] });
      setDialogOpen(false);
      resetForm();
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Employé.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employes'] });
    }
  });

  const resetForm = () => {
    setFormData({
      nom_complet: "",
      direction: "Affaires publiques",
      secteur_activite: "Municipal",
      poste_titre: "",
      salaire_annuel: "",
      charges_sociales_pourcentage: "16",
      heures_semaine: "35",
      taux_horaire_individuel: "",
      cible_heures_annuelle: "1300",
      statut: "Actif"
    });
    setEmployeEnEdition(null);
  };

  const handleOpenDialog = (employe = null) => {
    if (employe) {
      setEmployeEnEdition(employe);
      setFormData({
        nom_complet: employe.nom_complet,
        direction: employe.direction,
        secteur_activite: employe.secteur_activite,
        poste_titre: employe.poste_titre,
        salaire_annuel: employe.salaire_annuel.toString(),
        charges_sociales_pourcentage: (employe.charges_sociales_pourcentage || 16).toString(),
        heures_semaine: (employe.heures_semaine || 35).toString(),
        taux_horaire_individuel: employe.taux_horaire_individuel.toString(),
        cible_heures_annuelle: employe.cible_heures_annuelle.toString(),
        statut: employe.statut
      });
    } else {
      resetForm();
    }
    setDialogOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    const data = {
      ...formData,
      salaire_annuel: parseFloat(formData.salaire_annuel),
      charges_sociales_pourcentage: parseFloat(formData.charges_sociales_pourcentage),
      heures_semaine: parseFloat(formData.heures_semaine),
      taux_horaire_individuel: parseFloat(formData.taux_horaire_individuel),
      cible_heures_annuelle: parseInt(formData.cible_heures_annuelle)
    };

    if (employeEnEdition) {
      updateMutation.mutate({ id: employeEnEdition.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleDelete = (id) => {
    if (confirm("Êtes-vous sûr de vouloir supprimer cet employé?")) {
      deleteMutation.mutate(id);
    }
  };

  // Filtrage
  const employesFiltres = employesAvecCouts.filter(emp => {
    const matchRecherche = emp.nom_complet.toLowerCase().includes(recherche.toLowerCase());
    const matchDirection = directionFiltre === "toutes" || emp.direction === directionFiltre;
    return matchRecherche && matchDirection;
  });

  // Stats
  const stats = {
    total: employesAvecCouts.length,
    actifs: employesAvecCouts.filter(e => e.statut === "Actif").length,
    salaireTotal: employesAvecCouts
      .filter(e => e.statut === "Actif")
      .reduce((sum, e) => sum + e.salaire_annuel, 0),
    coutReelTotal: employesAvecCouts
      .filter(e => e.statut === "Actif")
      .reduce((sum, e) => sum + e.coutReelAnnuel, 0)
  };

  // Calculer le coût réel en temps réel dans le formulaire
  const calculateCoutReel = () => {
    const salaire = parseFloat(formData.salaire_annuel) || 0;
    const charges = parseFloat(formData.charges_sociales_pourcentage) || 16;
    const heures = parseFloat(formData.heures_semaine) || 35;
    
    const coutAnnuel = salaire * (1 + charges / 100);
    const heuresAnnuelles = heures * 52;
    const coutHoraire = heuresAnnuelles > 0 ? coutAnnuel / heuresAnnuelles : 0;
    
    return { coutAnnuel, heuresAnnuelles, coutHoraire };
  };

  const coutReel = calculateCoutReel();

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <span className="text-4xl">👥</span>
            Gestion des Employés
          </h1>
          <p className="text-gray-600 mt-1">Gérer les employés, départements et salaires</p>
        </div>
        <Button onClick={() => handleOpenDialog()}>
          <Plus className="w-4 h-4 mr-2" />
          Nouvel employé
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">Total employés</p>
            <p className="text-3xl font-bold">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-green-600">Employés actifs</p>
            <p className="text-3xl font-bold text-green-700">{stats.actifs}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-gray-600">Salaires annuels</p>
            <p className="text-3xl font-bold">{(stats.salaireTotal / 1000).toFixed(0)}K$</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-red-600">Coût réel (avec charges)</p>
            <p className="text-3xl font-bold text-red-700">{(stats.coutReelTotal / 1000).toFixed(0)}K$</p>
            <p className="text-xs text-gray-500 mt-1">
              +{((stats.coutReelTotal - stats.salaireTotal) / 1000).toFixed(0)}K$ de charges
            </p>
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
          </div>
        </CardContent>
      </Card>

      {/* Tableau */}
      <Card>
        <CardContent className="pt-6">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nom</TableHead>
                  <TableHead>Direction</TableHead>
                  <TableHead>Poste</TableHead>
                  <TableHead className="text-right">Salaire</TableHead>
                  <TableHead className="text-right">Charges</TableHead>
                  <TableHead className="text-right">Coût réel</TableHead>
                  <TableHead className="text-right">h/semaine</TableHead>
                  <TableHead className="text-right">Coût/h réel</TableHead>
                  <TableHead className="text-right">Taux facturé</TableHead>
                  <TableHead>Statut</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employesFiltres.map((emp) => (
                  <TableRow key={emp.id}>
                    <TableCell className="font-medium">{emp.nom_complet}</TableCell>
                    <TableCell>{emp.direction}</TableCell>
                    <TableCell>{emp.poste_titre}</TableCell>
                    <TableCell className="text-right">{(emp.salaire_annuel / 1000).toFixed(0)}K$</TableCell>
                    <TableCell className="text-right text-orange-600">
                      +{emp.charges_sociales_pourcentage || 16}%
                    </TableCell>
                    <TableCell className="text-right font-semibold">
                      {(emp.coutReelAnnuel / 1000).toFixed(0)}K$
                    </TableCell>
                    <TableCell className="text-right">{emp.heures_semaine || 35}h</TableCell>
                    <TableCell className="text-right text-red-600 font-semibold">
                      {emp.coutHoraireReel.toFixed(2)}$/h
                    </TableCell>
                    <TableCell className="text-right text-green-600 font-semibold">
                      {emp.taux_horaire_individuel}$/h
                    </TableCell>
                    <TableCell>
                      <Badge className={emp.statut === "Actif" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>
                        {emp.statut}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleOpenDialog(emp)}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleDelete(emp.id)}
                        >
                          <Trash2 className="w-4 h-4 text-red-600" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {employeEnEdition ? "Modifier l'employé" : "Nouvel employé"}
            </DialogTitle>
            <DialogDescription>
              Remplissez les informations de l'employé
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <Label htmlFor="nom_complet">Nom complet *</Label>
                <Input
                  id="nom_complet"
                  value={formData.nom_complet}
                  onChange={(e) => setFormData({...formData, nom_complet: e.target.value})}
                  required
                />
              </div>

              <div>
                <Label htmlFor="direction">Direction *</Label>
                <Select 
                  value={formData.direction}
                  onValueChange={(value) => setFormData({...formData, direction: value})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Affaires publiques">Affaires publiques</SelectItem>
                    <SelectItem value="Admin">Admin</SelectItem>
                    <SelectItem value="Analyste">Analyste</SelectItem>
                    <SelectItem value="Graphisme">Graphisme</SelectItem>
                    <SelectItem value="Web">Web</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="secteur_activite">Secteur d'activité *</Label>
                <Select 
                  value={formData.secteur_activite}
                  onValueChange={(value) => setFormData({...formData, secteur_activite: value})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Santé">Santé</SelectItem>
                    <SelectItem value="Municipal">Municipal</SelectItem>
                    <SelectItem value="Fédéral">Fédéral</SelectItem>
                    <SelectItem value="Provincial">Provincial</SelectItem>
                    <SelectItem value="Énergie">Énergie</SelectItem>
                    <SelectItem value="Transport">Transport</SelectItem>
                    <SelectItem value="Environnement">Environnement</SelectItem>
                    <SelectItem value="Autre">Autre</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="col-span-2">
                <Label htmlFor="poste_titre">Titre du poste *</Label>
                <Input
                  id="poste_titre"
                  value={formData.poste_titre}
                  onChange={(e) => setFormData({...formData, poste_titre: e.target.value})}
                  required
                />
              </div>

              {/* Salaire et charges */}
              <div className="col-span-2 p-4 bg-blue-50 rounded-lg space-y-4">
                <h3 className="font-semibold text-blue-900">💰 Rémunération et Coûts</h3>
                
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="salaire_annuel">Salaire annuel (CAD) *</Label>
                    <Input
                      id="salaire_annuel"
                      type="number"
                      min="0"
                      step="1000"
                      value={formData.salaire_annuel}
                      onChange={(e) => setFormData({...formData, salaire_annuel: e.target.value})}
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="charges_sociales_pourcentage">Charges sociales (%)</Label>
                    <Input
                      id="charges_sociales_pourcentage"
                      type="number"
                      min="0"
                      max="100"
                      step="0.1"
                      value={formData.charges_sociales_pourcentage}
                      onChange={(e) => setFormData({...formData, charges_sociales_pourcentage: e.target.value})}
                    />
                    <p className="text-xs text-gray-500 mt-1">Par défaut: 16%</p>
                  </div>

                  <div>
                    <Label htmlFor="heures_semaine">Heures/semaine</Label>
                    <Input
                      id="heures_semaine"
                      type="number"
                      min="0"
                      max="40"
                      step="0.5"
                      value={formData.heures_semaine}
                      onChange={(e) => setFormData({...formData, heures_semaine: e.target.value})}
                    />
                    <p className="text-xs text-gray-500 mt-1">Par défaut: 35h</p>
                  </div>
                </div>

                {/* Calculs en temps réel */}
                <div className="grid grid-cols-3 gap-4 pt-3 border-t border-blue-200">
                  <div>
                    <p className="text-xs text-gray-600">Coût réel annuel</p>
                    <p className="text-lg font-bold text-blue-900">
                      {(coutReel.coutAnnuel / 1000).toFixed(1)}K$
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600">Heures annuelles</p>
                    <p className="text-lg font-bold text-blue-900">
                      {coutReel.heuresAnnuelles.toFixed(0)}h
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-600">Coût horaire réel</p>
                    <p className="text-lg font-bold text-red-600">
                      {coutReel.coutHoraire.toFixed(2)}$/h
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <Label htmlFor="taux_horaire_individuel">Taux facturé ($/h) *</Label>
                <Input
                  id="taux_horaire_individuel"
                  type="number"
                  min="0"
                  step="10"
                  value={formData.taux_horaire_individuel}
                  onChange={(e) => setFormData({...formData, taux_horaire_individuel: e.target.value})}
                  required
                />
                {formData.taux_horaire_individuel && coutReel.coutHoraire > 0 && (
                  <p className={`text-xs mt-1 ${
                    parseFloat(formData.taux_horaire_individuel) > coutReel.coutHoraire 
                      ? 'text-green-600' 
                      : 'text-red-600'
                  }`}>
                    {parseFloat(formData.taux_horaire_individuel) > coutReel.coutHoraire 
                      ? `✓ Marge: ${(((parseFloat(formData.taux_horaire_individuel) - coutReel.coutHoraire) / parseFloat(formData.taux_horaire_individuel)) * 100).toFixed(1)}%`
                      : `⚠ En dessous du coût réel!`
                    }
                  </p>
                )}
              </div>

              <div>
                <Label htmlFor="cible_heures_annuelle">Cible heures annuelle</Label>
                <Input
                  id="cible_heures_annuelle"
                  type="number"
                  min="500"
                  max="2000"
                  value={formData.cible_heures_annuelle}
                  onChange={(e) => setFormData({...formData, cible_heures_annuelle: e.target.value})}
                  required
                />
              </div>

              <div className="col-span-2">
                <Label htmlFor="statut">Statut</Label>
                <Select 
                  value={formData.statut}
                  onValueChange={(value) => setFormData({...formData, statut: value})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Actif">Actif</SelectItem>
                    <SelectItem value="Inactif">Inactif</SelectItem>
                    <SelectItem value="Congé parental">Congé parental</SelectItem>
                    <SelectItem value="Congé maladie">Congé maladie</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Annuler
              </Button>
              <Button type="submit">
                {employeEnEdition ? "Sauvegarder" : "Créer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
