import React from 'react';
import { ArrowLeft, HelpCircle } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';

interface TopicContent {
  id: string;
  title: string;
  content: React.ReactNode;
  relatedTopics: string[];
}

export default function TopicDetail() {
  const navigate = useNavigate();
  const { topicId } = useParams();

  const topics: Record<string, TopicContent> = {
    '1': {
      id: '1',
      title: 'Ajouter de nouveaux fournisseurs',
      content: (
        <div className="space-y-4">
          <p>
            Ajouter de nouveaux fournisseurs à votre compte SupplyChef est une démarche simple. Suivez ces étapes pour développer votre réseau de fournisseurs :
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 1 : Accéder aux fournisseurs</h3>
          <p>
            Depuis votre tableau de bord, appuyez sur l'onglet « Fournisseurs » dans la barre de navigation en bas de l'écran.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 2 : Ajouter un nouveau fournisseur</h3>
          <p>
            Appuyez sur le bouton « + » en bas à droite ou sur le bouton « Ajouter un fournisseur » en haut de l'écran.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 3 : Saisir les informations du fournisseur</h3>
          <p>
            Remplissez les informations requises :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Nom de la société fournisseur</li>
            <li>Catégorie du fournisseur (ex. : Fruits &amp; légumes, Viande, Boulangerie)</li>
            <li>Indiquez si vous êtes déjà client</li>
            <li>Numéro client (si applicable)</li>
            <li>Qui reçoit vos commandes (commercial, service des commandes, ou les deux)</li>
          </ul>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 4 : Ajouter les coordonnées</h3>
          <p>
            Saisissez le nom de votre commercial, son numéro de téléphone et le mode de contact préféré (e-mail, appel téléphonique, SMS ou WhatsApp).
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 5 : Partager le guide de commande (optionnel)</h3>
          <p>
            Vous pouvez choisir de :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Envoyer un fichier numérique (PDF, Excel, CSV)</li>
            <li>Télécharger une photo d'un guide de commande imprimé</li>
            <li>Saisir les informations manuellement plus tard</li>
          </ul>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 6 : Finaliser</h3>
          <p>
            Appuyez sur « Ajouter le fournisseur » pour terminer. Votre nouveau fournisseur apparaîtra désormais dans votre liste de fournisseurs.
          </p>
        </div>
      ),
      relatedTopics: ['3', '9', '12']
    },

    '2': {
      id: '2',
      title: 'Rôles et permissions',
      content: (
        <div className="space-y-4">
          <p>
            L'écran Rôles et Permissions vous permet de contrôler ce que chaque membre de votre équipe peut faire dans SupplyChef. Vous pouvez voir tous vos collaborateurs en un seul endroit, leur attribuer un rôle et supprimer les personnes qui n'ont plus besoin d'accès.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 1 : Ouvrir Rôles &amp; Permissions</h3>
          <p>
            Ouvrez le menu de navigation en appuyant sur l'icône menu, puis allez dans Mon établissement → Préférences → Équipe → Attribuer des rôles.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 2 : Consulter votre équipe</h3>
          <p>
            Chaque membre de l'équipe apparaît avec son avatar et son nom. Appuyez sur l'icône de recherche en haut à droite pour trouver rapidement une personne si votre liste est longue.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 3 : Attribuer ou modifier un rôle</h3>
          <p>
            Sous le nom de chaque membre, vous verrez les options de rôle disponibles. Appuyez sur le rôle que vous souhaitez attribuer — il sera mis en surbrillance avec une bordure verte foncée et une coche pour confirmer la sélection. Le changement est immédiat, aucun bouton d'enregistrement n'est nécessaire.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 4 : Supprimer un membre de l'équipe</h3>
          <p>
            Appuyez sur l'icône corbeille rouge à droite de la carte d'un membre. Une confirmation vous sera demandée avant la suppression. L'historique des commandes reste visible dans les enregistrements de votre compte.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Conseils</h3>
          <ul className="list-disc pl-6 space-y-2">
            <li>Ne supprimez un membre qu'une fois certain qu'il a quitté votre établissement.</li>
            <li>Pour ajouter quelqu'un de nouveau, consultez le guide « Ajouter des membres à l'équipe ».</li>
            <li>Les changements de rôle sont instantanés — le membre n'a pas besoin de se déconnecter et de se reconnecter.</li>
          </ul>
        </div>
      ),
      relatedTopics: ['8', '3', '12']
    },

    '3': {
      id: '3',
      title: 'Suivre vos commandes',
      content: (
        <div className="space-y-4">
          <p>
            Suivre vos commandes dans SupplyChef vous permet de garder le contrôle sur votre gestion des stocks. Voici comment utiliser efficacement le suivi des commandes :
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Les deux onglets : À venir et Passées</h3>
          <p>
            En haut de l'écran Commandes, vous trouverez toujours deux onglets :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li><span className="font-medium">À venir</span> — commandes en attente, confirmées, en traitement, en livraison ou partielles</li>
            <li><span className="font-medium">Passées</span> — commandes livrées, payées ou annulées</li>
          </ul>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Filtrer par statut</h3>
          <p>
            Sous les onglets, appuyez sur un badge de statut pour n'afficher que les commandes correspondantes. Pour les commandes à venir : Tous, En attente, Confirmé, En traitement, En livraison, Partiel. Pour les commandes passées : Tous, Livré, Payé, Annulé.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Commandes groupées par date de livraison</h3>
          <p>
            Les commandes sont automatiquement regroupées par date de livraison, avec des en-têtes affichant Aujourd'hui, Demain ou la date exacte pour les commandes plus éloignées. Appuyez sur un en-tête de groupe pour le réduire ou le développer.
          </p>
          <p>Chaque carte de commande affiche :</p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Logo et nom du fournisseur</li>
            <li>Numéro de référence de la commande</li>
            <li>Date et heure de livraison</li>
            <li>Badge de statut avec code couleur</li>
            <li>Nombre d'articles et montant total</li>
          </ul>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Alertes de livraison partielle</h3>
          <p>
            Si une livraison est arrivée avec des articles manquants, la carte de commande est surlignée en orange avec le message « Vérification requise ». Appuyez sur la carte pour ouvrir les détails complets.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Repasser une commande</h3>
          <p>
            Dans l'onglet Passées, chaque commande livrée dispose d'un bouton vert <span className="font-medium">Recom.</span> Appuyez dessus pour créer un brouillon de commande avec les mêmes articles et quantités, prêt à être vérifié et envoyé à nouveau.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Historique dans le chat fournisseur</h3>
          <p>
            Vous pouvez également consulter l'historique des commandes d'un fournisseur spécifique en ouvrant sa conversation et en appuyant sur l'icône horloge en haut à droite.
          </p>
        </div>
      ),
      relatedTopics: ['1', '6', '12']
    },

    '4': {
      id: '4',
      title: 'Configurer votre inventaire',
      content: (
        <div className="space-y-4">
          <p>
            L'inventaire dans SupplyChef est organisé autour de zones de stockage — les espaces physiques de votre établissement où sont conservés vos stocks, comme la chambre froide, le cellier ou le congélateur. Vous créez d'abord les zones, puis vous y ajoutez les articles.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 1 : Ouvrir l'écran Inventaire</h3>
          <p>
            Appuyez sur <span className="font-medium">Inventaire</span> dans la barre de navigation en bas. Vous arriverez sur l'écran des zones de stockage, qui affiche en haut un récapitulatif avec le nombre total de zones, d'articles et la valeur totale de votre inventaire.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 2 : Créer votre première zone de stockage</h3>
          <p>
            Appuyez sur la bannière bleue « Créer une nouvelle zone de stockage ». Saisissez le nom de la zone (ex. : Chambre froide, Cellier, Congélateur, Réfrigérateur bar) et une description courte optionnelle. Appuyez sur Enregistrer — la zone apparaît immédiatement dans votre liste.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 3 : Ajouter des articles à une zone</h3>
          <p>
            Appuyez sur le bouton vert <span className="font-medium">+</span> en bas à droite pour ouvrir le formulaire Ajouter un stock. Remplissez les champs suivants :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Nom du produit — tapez pour rechercher parmi les produits existants ou saisissez un nouveau nom</li>
            <li>Zone de stockage — la zone à laquelle appartient cet article</li>
            <li>Catégorie (ex. : Viande, Produits laitiers, Fruits &amp; légumes, Épicerie)</li>
            <li>Quantité et unité de mesure (kg, litres, unités, cartons, etc.)</li>
            <li>Prix unitaire — la valeur totale est calculée automatiquement</li>
            <li>Niveau de seuil — la quantité à partir de laquelle une alerte de stock bas se déclenche</li>
            <li>Niveau minimum — le plancher critique en dessous duquel vous ne devez pas descendre</li>
            <li>Date d'expiration</li>
            <li>Interrupteur de notifications — activez-le pour recevoir des alertes de stock bas</li>
            <li>Une photo du produit (optionnel, appuyez sur l'icône appareil photo)</li>
          </ul>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 4 : Naviguer dans vos zones</h3>
          <p>
            Appuyez sur n'importe quelle carte de zone pour l'ouvrir et voir tous les articles qui y sont stockés, organisés par catégorie. Chaque article affiche sa quantité actuelle, son unité et sa valeur.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 5 : Options de zone</h3>
          <p>
            Appuyez sur l'icône trois points (⋮) sur une carte de zone pour ouvrir le menu d'options : Modifier le nom ou la description, Exporter la liste des articles, ou Supprimer la zone. Une zone doit être vide avant de pouvoir être supprimée.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Conseils</h3>
          <ul className="list-disc pl-6 space-y-2">
            <li>Utilisez des noms de zones que toute votre équipe connaît déjà — évitez les abréviations pouvant prêter à confusion.</li>
            <li>Définissez un niveau de seuil et un niveau minimum pour chaque article dont vous ne pouvez pas vous permettre de manquer.</li>
          </ul>
        </div>
      ),
      relatedTopics: ['7', '10', '11']
    },

    '5': {
      id: '5',
      title: 'Offres fournisseurs',
      content: (
        <div className="space-y-4">
          <p>
            La page Fournisseurs est l'endroit où vous découvrez de nouveaux fournisseurs et explorez ce qu'ils proposent. En naviguant par catégorie ou en cherchant directement par nom de produit, vous pouvez comparer les options et trouver le bon fournisseur pour chaque ingrédient sans quitter l'application.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 1 : Ouvrir la page Fournisseurs</h3>
          <p>
            Appuyez sur l'icône Fournisseurs dans la barre de navigation en bas et assurez-vous d'être sur l'onglet Fournisseurs.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 2 : Découvrir des fournisseurs par catégorie</h3>
          <p>
            Faites défiler vers le bas au-delà de vos fournisseurs existants jusqu'à la section « Découvrir de nouveaux fournisseurs ». Appuyez sur une tuile de catégorie — par exemple Fruits &amp; légumes, Viande, Poisson ou Boulangerie — pour voir tous les fournisseurs disponibles dans cette catégorie. Chaque carte fournisseur affiche leur nom, logo, catégorie et note.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 3 : Consulter le profil et le catalogue d'un fournisseur</h3>
          <p>
            Appuyez sur une carte fournisseur pour ouvrir son profil. Vous verrez ses coordonnées, son adresse et sa catégorie. Appuyez sur le bouton <span className="font-medium">Catalogue</span> pour parcourir la liste complète des produits qu'il propose, avec les prix et les unités.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 4 : Rechercher par nom de produit</h3>
          <p>
            Utilisez la barre de recherche en haut de la page Fournisseurs pour chercher directement par nom de produit. Les résultats sont divisés en deux sections :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li><span className="font-medium">Fournisseurs correspondants</span> — fournisseurs dont le nom correspond à votre recherche</li>
            <li><span className="font-medium">Produits correspondants</span> — produits individuels correspondant à votre recherche, avec le prix, l'unité et le fournisseur proposant chacun d'eux</li>
          </ul>
          <p>Appuyez sur une carte produit pour ouvrir le chat de ce fournisseur, ou sur le bouton Catalogue pour voir tous ses autres produits.</p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 5 : Se connecter à un nouveau fournisseur</h3>
          <p>
            Une fois que vous avez trouvé un fournisseur avec lequel vous souhaitez travailler, ouvrez son profil et appuyez sur <span className="font-medium">Ajouter</span> pour le connecter à votre compte. Il apparaîtra alors dans votre liste Mes Fournisseurs et vous pourrez commencer à passer des commandes immédiatement.
          </p>
        </div>
      ),
      relatedTopics: ['1', '9', '12']
    },

    '6': {
      id: '6',
      title: 'Filtrer et gérer vos commandes',
      content: (
        <div className="space-y-4">
          <p>
            L'écran Commandes vous offre une vue en temps réel de toutes vos commandes actives et passées, regroupées par date de livraison. Ce guide se concentre sur le filtrage de vos commandes, la compréhension des états d'alerte et la répétition rapide d'une commande précédente.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Accéder à l'écran Commandes</h3>
          <p>
            Appuyez sur l'onglet <span className="font-medium">Commandes</span> dans la barre de navigation en bas. Toutes vos commandes s'affichent, regroupées par date de livraison.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Filtrer par statut</h3>
          <p>
            Sous les onglets À venir / Passées, appuyez sur un badge de statut pour filtrer l'affichage :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li><span className="text-yellow-600 font-medium">En attente</span> — commande envoyée mais pas encore confirmée</li>
            <li><span className="text-green-600 font-medium">Confirmé</span> — le fournisseur a accepté votre commande</li>
            <li><span className="text-blue-600 font-medium">En traitement</span> — la commande est en cours de préparation</li>
            <li><span className="text-purple-600 font-medium">En livraison</span> — la commande est en route</li>
            <li><span className="text-orange-500 font-medium">Partiel</span> — livraison incomplète reçue</li>
            <li><span className="text-green-700 font-medium">Livré</span> — commande reçue en totalité</li>
            <li><span className="text-red-600 font-medium">Annulé</span> — commande annulée</li>
          </ul>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Alertes de livraison partielle</h3>
          <p>
            Si une livraison est arrivée avec des articles manquants, la carte de commande est surlignée en orange avec le message « Vérification requise ». Appuyez sur la carte pour ouvrir les détails et noter les écarts.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Repasser une commande passée</h3>
          <p>
            Dans l'onglet Passées, chaque commande livrée dispose d'un bouton vert <span className="font-medium">Recom.</span> Appuyez dessus pour créer un nouveau brouillon avec les mêmes articles et quantités, prêt à être envoyé à nouveau.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Voir les détails d'une commande</h3>
          <p>
            Appuyez sur une carte de commande pour ouvrir la vue détaillée complète : tous les articles avec quantités et prix, la date et l'adresse de livraison, le statut actuel et les éventuelles notes.
          </p>
        </div>
      ),
      relatedTopics: ['3', '1', '12']
    },

    '7': {
      id: '7',
      title: 'Gérer vos zones de stockage',
      content: (
        <div className="space-y-4">
          <p>
            Les zones de stockage dans SupplyChef représentent les espaces physiques de votre établissement où sont conservés vos stocks. Garder vos zones bien organisées accélère les inventaires et permet à toute votre équipe de savoir où trouver les produits.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Consulter vos zones</h3>
          <p>
            Ouvrez l'onglet <span className="font-medium">Inventaire</span> dans la barre de navigation en bas. En haut de l'écran, un récapitulatif affiche le nombre total de zones, d'articles et la valeur totale de l'inventaire. Chaque carte de zone indique le nom, la description optionnelle, le nombre d'articles et la valeur totale stockée.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Créer une nouvelle zone</h3>
          <p>
            Appuyez sur la bannière bleue « Créer une nouvelle zone de stockage ». Saisissez un nom et une description optionnelle, puis appuyez sur Enregistrer. La nouvelle zone apparaît immédiatement dans votre liste.
          </p>
          <p>Noms de zones courants à envisager :</p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Chambre froide</li>
            <li>Cellier / Épicerie sèche</li>
            <li>Congélateur</li>
            <li>Réfrigérateur bar</li>
            <li>Cuisine de préparation</li>
            <li>Salle</li>
          </ul>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Ouvrir une zone</h3>
          <p>
            Appuyez n'importe où sur une carte de zone (sauf l'icône ⋮) pour l'ouvrir. Vous verrez tous les articles stockés dans cette zone, groupés par catégorie, avec les quantités et les valeurs.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Options de zone — Modifier, Exporter, Supprimer</h3>
          <p>
            Appuyez sur l'icône trois points (⋮) sur une carte de zone pour ouvrir le panneau d'options :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li><span className="font-medium">Modifier</span> — renommer la zone ou mettre à jour sa description</li>
            <li><span className="font-medium">Exporter</span> — télécharger la liste de tous les articles dans cette zone</li>
            <li><span className="font-medium">Supprimer</span> — supprime la zone de votre compte. La zone doit être vide avant de pouvoir être supprimée ; déplacez ou retirez d'abord tous les articles.</li>
          </ul>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Rechercher une zone</h3>
          <p>
            Appuyez sur l'icône de recherche (loupe) en haut à droite de l'écran Inventaire. Une barre de recherche apparaît — tapez le nom d'une zone pour filtrer la liste instantanément.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Conseils</h3>
          <ul className="list-disc pl-6 space-y-2">
            <li>Ne supprimez pas une zone si elle contient encore des articles — l'application l'empêchera et affichera une erreur.</li>
            <li>Utilisez l'option Exporter en fin de semaine ou de mois pour garder un historique des niveaux de stock.</li>
          </ul>
        </div>
      ),
      relatedTopics: ['4', '10', '11']
    },

    '8': {
      id: '8',
      title: "Ajouter des membres à l'équipe",
      content: (
        <div className="space-y-4">
          <p>
            Vous pouvez inviter des personnes à rejoindre votre compte SupplyChef pour qu'elles puissent aider à gérer les commandes, vérifier les stocks et suivre les livraisons depuis leur propre téléphone. Les invitations sont envoyées via WhatsApp avec un code unique.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 1 : Ouvrir Ajouter un membre</h3>
          <p>
            Ouvrez le menu de navigation, appuyez sur <span className="font-medium">Mon établissement</span>, sélectionnez <span className="font-medium">Préférences</span>, appuyez sur <span className="font-medium">Équipe</span>, puis sur <span className="font-medium">Ajouter un membre</span>.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 2 : Saisir les informations du membre</h3>
          <p>
            Remplissez le formulaire :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Nom du contact — prénom et nom de famille</li>
            <li>Indicatif pays — appuyez sur le sélecteur pour choisir le bon indicatif téléphonique (par défaut +212)</li>
            <li>Numéro de téléphone — le numéro mobile sur lequel l'invitation WhatsApp sera envoyée</li>
          </ul>
          <p>Vous pouvez également appuyer sur « Ajouter depuis les contacts » pour sélectionner directement quelqu'un dans le répertoire de votre téléphone.</p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 3 : Envoyer l'invitation</h3>
          <p>
            Appuyez sur le bouton vert <span className="font-medium">Ajouter</span> en bas. SupplyChef génèrera un code d'invitation unique à 6 caractères et ouvrira WhatsApp avec un message d'invitation pré-rédigé. Appuyez simplement sur Envoyer dans WhatsApp pour le transmettre.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 4 : Partager le code d'invitation</h3>
          <p>
            Après l'envoi, un écran de succès affiche le code d'invitation. Assurez-vous que votre nouveau membre saisit exactement ce code lors de sa première connexion à l'application — c'est ce qui lie son compte à votre établissement.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Gérer les membres existants</h3>
          <p>
            Pour consulter votre équipe complète, modifier les rôles ou supprimer un membre qui a quitté l'établissement, rendez-vous dans Attribuer des rôles dans la section Équipe. Consultez le guide « Rôles et permissions » pour plus de détails.
          </p>
        </div>
      ),
      relatedTopics: ['2', '3', '12']
    },

    '9': {
      id: '9',
      title: 'Passer des commandes sur la marketplace',
      content: (
        <div className="space-y-4">
          <p>
            Les commandes dans SupplyChef se passent depuis la page Fournisseurs et le chat fournisseur. Vous trouvez le produit ou le fournisseur dont vous avez besoin, ajoutez des articles à votre panier depuis leur catalogue, et envoyez la commande — le fournisseur la reçoit via son mode de contact préféré.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 1 : Trouver votre fournisseur ou produit</h3>
          <p>
            Accédez à la page Fournisseurs depuis la barre de navigation en bas. Vous pouvez :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Rechercher par nom de produit dans la barre de recherche — les résultats affichent les produits correspondants avec le fournisseur, le prix et l'unité</li>
            <li>Parcourir par catégorie de fournisseur dans la section « Découvrir de nouveaux fournisseurs »</li>
            <li>Appuyer directement sur un fournisseur dans votre liste Mes Fournisseurs</li>
          </ul>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 2 : Parcourir le catalogue du fournisseur</h3>
          <p>
            Appuyez sur le bouton <span className="font-medium">Catalogue</span> sur une carte produit ou sur le profil d'un fournisseur. Le catalogue affiche tous les produits proposés par ce fournisseur — nom, prix et unité — afin que vous puissiez sélectionner exactement ce dont vous avez besoin.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 3 : Ajouter des articles à votre panier</h3>
          <p>
            Dans le catalogue, appuyez sur le bouton <span className="font-medium">+</span> à côté de chaque article que vous souhaitez commander et définissez la quantité. Les articles sont ajoutés automatiquement à votre panier.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 4 : Vérifier et envoyer la commande</h3>
          <p>
            Lorsque vous êtes prêt, accédez à l'écran de récapitulatif de commande. Vous y verrez :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Tous les articles avec quantités et prix</li>
            <li>Sous-total, détail de la TVA et total</li>
            <li>Date de livraison — appuyez sur l'icône calendrier pour choisir votre date et créneau horaire préférés</li>
            <li>Un champ de note pour les instructions spéciales (ex. : code d'entrée, livraison matinale)</li>
          </ul>
          <p>
            Appuyez sur <span className="font-medium">Envoyer la commande</span>. La commande est soumise et envoyée au fournisseur via sa méthode préférée — message in-app, WhatsApp, e-mail ou téléphone.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 5 : Suivre la commande</h3>
          <p>
            La commande apparaît immédiatement dans votre écran Commandes avec le statut <span className="font-medium">En attente</span>. Consultez le guide « Suivre vos commandes » pour assurer le suivi.
          </p>
        </div>
      ),
      relatedTopics: ['5', '3', '12']
    },

    '10': {
      id: '10',
      title: 'Enregistrer les pertes',
      content: (
        <div className="space-y-4">
          <p>
            L'écran Enregistrement des pertes vous permet de consigner les pertes alimentaires et produits afin de suivre les coûts, identifier les tendances et commander plus précisément à l'avenir. Toute quantité enregistrée est automatiquement déduite de votre inventaire actuel — aucun ajustement manuel nécessaire.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 1 : Ouvrir Enregistrement des pertes</h3>
          <p>
            Appuyez sur <span className="font-medium">Inventaire</span> dans la barre de navigation en bas. En haut de l'écran, vous verrez deux onglets — appuyez sur <span className="font-medium">Enregistrement des pertes</span> (le deuxième onglet) pour basculer vers la vue des pertes.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 2 : Comprendre l'écran</h3>
          <ul className="list-disc pl-6 space-y-2">
            <li>Une barre de recherche pour trouver un article spécifique par nom</li>
            <li>Des puces défilantes horizontalement en haut pour filtrer par catégorie de motif de perte</li>
            <li>Chaque carte de perte affiche : nom de l'article, qui l'a enregistré, quantité, unité, valeur et date</li>
            <li>Une icône corbeille rouge sur chaque carte pour supprimer une entrée</li>
            <li>La barre en bas de l'écran affiche toujours le total des quantités et la valeur totale des entrées visibles</li>
            <li>Une bannière bleue Exporter en haut permet de télécharger votre journal de pertes complet</li>
          </ul>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 3 : Enregistrer une nouvelle perte</h3>
          <p>
            Appuyez sur le bouton vert <span className="font-medium">+</span> en bas à droite. Le formulaire Ajouter une perte s'ouvre avec les champs suivants :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Photo — appuyez sur l'icône appareil photo pour joindre une image (optionnel)</li>
            <li>Nom du produit — tapez pour rechercher dans votre inventaire ; les articles correspondants apparaissent au fur et à mesure. Sélectionner un article remplit automatiquement la catégorie</li>
            <li>Motif de la perte — choisissez dans le menu déroulant (ex. : périmé, détérioration, sur-préparation, renversement ou casse, retour fournisseur)</li>
            <li>Date — par défaut aujourd'hui, appuyez pour modifier</li>
            <li>Quantité et unité de mesure</li>
            <li>Prix unitaire — la valeur totale est calculée automatiquement</li>
            <li>Commentaire — note optionnelle pour le contexte</li>
          </ul>
          <p>Appuyez sur <span className="font-medium">Enregistrer</span>. La quantité est immédiatement déduite du comptage de stock de cet article.</p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 4 : Supprimer une entrée</h3>
          <p>
            Appuyez sur l'icône corbeille rouge sur une carte de perte et confirmez la suppression. Les totaux par catégorie se mettent à jour automatiquement.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 5 : Exporter votre journal de pertes</h3>
          <p>
            Appuyez sur la bannière bleue Exporter en haut de la liste pour télécharger un rapport de vos entrées de pertes.
          </p>
        </div>
      ),
      relatedTopics: ['4', '7', '11']
    },

    '11': {
      id: '11',
      title: 'Alertes de stock bas',
      content: (
        <div className="space-y-4">
          <p>
            SupplyChef peut vous alerter lorsqu'un article d'inventaire tombe en dessous du niveau que vous avez défini, afin que vous puissiez recommander avant d'être à court. Les seuils sont configurés par article et les alertes sont visibles directement depuis votre tableau de bord.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 1 : Définir les seuils lors de l'ajout d'un article</h3>
          <p>
            Lorsque vous ajoutez un nouvel article à votre inventaire (bouton vert + depuis l'écran Inventaire), vous verrez deux champs de seuil dans le formulaire Ajouter un stock :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li><span className="font-medium">Niveau de seuil</span> — le minimum idéal à garder en stock. Une alerte se déclenche lorsque le stock tombe en dessous de ce nombre</li>
            <li><span className="font-medium">Niveau minimum</span> — le plancher critique en dessous duquel le service est en danger</li>
          </ul>
          <p>
            Assurez-vous que l'interrupteur <span className="font-medium">Notifications</span> sur le même formulaire est activé. Sans cela, le niveau de seuil est enregistré mais aucune alerte ne se déclenchera.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 2 : Consulter les articles en stock bas depuis le tableau de bord</h3>
          <p>
            Ouvrez l'onglet <span className="font-medium">Accueil</span> (tableau de bord). Dans la section aperçu des stocks, appuyez sur la carte <span className="font-medium">Stock bas</span>. Vous verrez un écran dédié affichant tous les articles tombés en dessous de leur niveau de seuil, groupés par catégorie. Chaque ligne indique :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Nom de l'article</li>
            <li>Date d'expiration (si définie)</li>
            <li>Quantité actuelle</li>
            <li>L'écart (en rouge) — à combien en dessous du niveau de seuil se trouve l'article</li>
          </ul>
          <p>
            En bas de chaque groupe de catégorie, la valeur totale des articles en stock bas est affichée. Appuyez sur le bouton <span className="font-medium">Ajouter du stock</span> en haut à droite pour accéder directement au formulaire d'ajout.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 3 : Configurer les préférences de notification</h3>
          <p>
            Pour contrôler comment les alertes vous parviennent, ouvrez le menu de navigation, allez dans <span className="font-medium">Paramètres</span> et appuyez sur <span className="font-medium">Paramètres de notification</span>. De là, vous pouvez :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Activer ou désactiver les alertes de stock bas sur l'ensemble de votre compte</li>
            <li>Choisir vos canaux de notification — in-app, SMS ou e-mail</li>
            <li>Définir les préférences d'horaire pour les alertes</li>
          </ul>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Conseils</h3>
          <ul className="list-disc pl-6 space-y-2">
            <li>Un bon niveau de seuil tient compte du délai de livraison de votre fournisseur. Si un fournisseur met deux jours à livrer, votre seuil doit représenter au moins deux jours d'utilisation normale.</li>
            <li>Revoyez les seuils avant les périodes chargées — vous devrez peut-être les augmenter temporairement.</li>
            <li>Le niveau minimum doit refléter le plancher absolu — la quantité en dessous de laquelle vous ne pouvez réellement plus servir vos clients.</li>
          </ul>
        </div>
      ),
      relatedTopics: ['4', '7', '10']
    },

    '12': {
      id: '12',
      title: 'Gérer les communications fournisseurs',
      content: (
        <div className="space-y-4">
          <p>
            Toutes vos conversations avec les fournisseurs sont accessibles depuis la page Fournisseurs. Vous pouvez envoyer des messages directement dans l'application ou via WhatsApp, consulter l'historique des commandes sans quitter une conversation, et voir d'un coup d'œil quels fournisseurs vous ont envoyé des messages non lus.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 1 : Ouvrir l'onglet Chat</h3>
          <p>
            Appuyez sur l'icône <span className="font-medium">Fournisseurs</span> dans la barre de navigation en bas. En haut de l'écran, vous verrez deux onglets — appuyez sur <span className="font-medium">Chat</span> pour accéder à votre boîte de réception. Chaque fournisseur dispose de son propre fil de conversation. Un point vert à côté du nom d'un fournisseur signifie qu'il y a des messages non lus. Un badge WhatsApp indique que ce fournisseur communique via WhatsApp plutôt que via le chat in-app.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 2 : Ouvrir une conversation et envoyer un message</h3>
          <p>
            Appuyez sur le fil d'un fournisseur pour ouvrir la conversation. Tapez votre message dans le champ en bas et appuyez sur la flèche d'envoi. Vous pouvez également :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Joindre un fichier ou une photo en appuyant sur l'icône pièce jointe (utile pour les factures ou les bons de livraison)</li>
            <li>Envoyer un message vocal avec le bouton audio</li>
            <li>Voir les cartes de commandes précédentes intégrées directement dans le fil de messages pour référence rapide</li>
          </ul>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 3 : Consulter l'historique des commandes dans une conversation</h3>
          <p>
            Appuyez sur l'icône horloge en haut à droite d'une conversation fournisseur pour ouvrir l'historique complet des commandes de ce fournisseur. De là, vous pouvez :
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Filtrer par statut : Tous, Confirmé, En attente, Livré, Annulé</li>
            <li>Filtrer par période : aujourd'hui, cette semaine, ce mois, ou une plage de dates personnalisée</li>
            <li>Appuyer sur n'importe quelle commande pour ouvrir ses détails complets sans quitter le chat</li>
          </ul>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 4 : Accéder à l'historique depuis l'onglet Fournisseurs</h3>
          <p>
            Dans l'onglet Fournisseurs, appuyez sur une carte fournisseur. Vous verrez une option <span className="font-medium">Historique des commandes</span> qui vous amène directement à leur chronologie de commandes avec les mêmes filtres.
          </p>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 5 : Chat in-app vs. WhatsApp</h3>
          <ul className="list-disc pl-6 space-y-2">
            <li>Les fournisseurs inscrits sur SupplyChef reçoivent vos messages via le chat in-app.</li>
            <li>Les fournisseurs ajoutés manuellement (fournisseurs externes) reçoivent les messages via WhatsApp. Leur fil affiche un badge de statut WhatsApp.</li>
            <li>Le mode de contact (in-app, WhatsApp, e-mail, téléphone, SMS) est défini lors de l'ajout initial du fournisseur et peut être mis à jour depuis son profil.</li>
          </ul>

          <h3 className="text-[17px] leading-5 font-medium text-[#111827] mt-6">Étape 6 : Gérer les notifications de messages</h3>
          <p>
            Pour ne jamais manquer une réponse fournisseur, ouvrez <span className="font-medium">Paramètres → Paramètres de notification</span> et activez les notifications de nouveaux messages. Vous pouvez choisir d'être notifié in-app, par SMS ou par e-mail.
          </p>
        </div>
      ),
      relatedTopics: ['1', '9', '3']
    }
  };

  const currentTopic = topicId && topics[topicId] ? topics[topicId] : {
    id: '0',
    title: 'Sujet introuvable',
    content: <p>Le sujet demandé est introuvable.</p>,
    relatedTopics: []
  };

  const relatedTopicsList = currentTopic.relatedTopics.map(id => topics[id]).filter(Boolean);

  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-10 bg-white px-4 py-3 flex items-center gap-4 border-b border-[#E5E7EB]">
        <button onClick={() => navigate(-1)} className="text-[#111827]">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <h1 className="text-[20px] leading-[28px] font-medium text-[#111827]">
          {currentTopic.title}
        </h1>
      </header>

      <div className="p-4">
        <div className="prose max-w-none">
          {currentTopic.content}
        </div>

        {relatedTopicsList.length > 0 && (
          <div className="mt-8">
            <h3 className="text-[17px] leading-5 font-medium text-[#111827] mb-4">
              Sujets associés
            </h3>
            <div className="space-y-2">
              {relatedTopicsList.map((topic) => (
                <button
                  key={topic.id}
                  onClick={() => navigate(`/restaurant/help_and_support/topic/${topic.id}`)}
                  className="w-full p-3 text-left bg-[#F6F7F6] rounded-lg hover:bg-[#F0FDF4] transition-colors"
                >
                  <span className="text-[14px] leading-5 text-[#111827]">
                    {topic.title}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-8 p-4 bg-[#F0FDF4] rounded-lg">
          <h3 className="text-[17px] leading-5 font-medium text-[#166534] mb-2">
            Vous avez encore besoin d'aide ?
          </h3>
          <p className="text-[14px] leading-5 text-[#166534] mb-4">
            Si vous n'avez pas trouvé ce que vous cherchez, notre équipe d'assistance est prête à vous aider.
          </p>
          <button
            onClick={() => navigate('/restaurant/help_and_support/contact')}
            className="w-full py-3 bg-[#22C55E] text-white rounded-lg font-medium"
          >
            Contacter le support
          </button>
        </div>
      </div>

      {/* Bouton contact flottant */}
      <button
        onClick={() => navigate('/restaurant/help_and_support/contact')}
        className="fixed right-4 bottom-24 w-14 h-14 bg-[#22C55E] rounded-full flex items-center justify-center shadow-lg"
      >
        <HelpCircle className="w-6 h-6 text-white" />
      </button>
    </div>
  );
}