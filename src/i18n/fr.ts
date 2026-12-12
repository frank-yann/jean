import type { MessageKey } from './en'

export const fr: Record<MessageKey, string> = {
  'nav.general': 'Général',
  'nav.appearance': 'Apparence',
  'nav.keybindings': 'Raccourcis clavier',
  'nav.backends': 'Backends',
  'nav.terminal': 'Terminal',
  'nav.magic-prompts': 'Prompts magiques',
  'nav.opinionated': 'Opinions',
  'nav.mcp-servers': 'Serveurs MCP',
  'nav.integrations': 'Intégrations',
  'nav.web-access': 'Accès web',
  'nav.usage': 'Utilisation',
  'settings.page': 'Page des réglages',
  'language.label': "Langue de l'interface",
  'language.system': 'Système',
  'language.description':
    "Langue de l'interface de Jean (cet appareil uniquement)",
  'chat.placeholder':
    'Demandez ce que vous voulez. @ fichiers, # tickets, / commandes, $ skills',
  'chat.placeholderQueue': 'Mettre une suite en file d’attente...',
  'chat.takeOrAttachPhoto': 'Prendre ou joindre une photo',
  'chat.attachPhoto': 'Joindre une photo',
  'chat.dictationUnavailable': 'Dictée vocale indisponible',
  'chat.stopDictation': 'Arrêter la dictée vocale',
  'chat.startDictation': 'Démarrer la dictée vocale',
  'chat.dictation': 'Dictée vocale',
  'chat.dictationUnavailableHint':
    'Dictée vocale indisponible dans ce navigateur (sur iOS, utilise le micro du clavier)',
  'chat.dictationUnavailableBrowser':
    'Dictée vocale indisponible dans ce navigateur',
  'chat.microphoneAccessDenied': 'Accès au micro refusé',
  'chat.dictationError': 'Erreur de dictée vocale : {error}',
  'chat.dictationStartFailed': 'Impossible de démarrer la dictée vocale',
  'send.send': 'Envoyer',
  'send.sendInBackground': 'Envoyer en arrière-plan',
  'send.sendMessage': 'Envoyer le message',
  'send.sendMessageTooltip':
    'Envoyer le message (Entrée) · Envoyer en arrière-plan ({shortcut})',
  'send.cancel': 'Annuler',
  'send.skipToNext': 'Passer au suivant',
  'send.cancelTooltip': 'Annuler ({shortcut})',
  'send.skipToNextTooltip':
    'Passer au message suivant en file d’attente ({shortcut})',
  'send.steer': 'Rediriger',
  'send.queue': 'File d’attente',
  'send.steerTooltip': 'Rediriger le tour en cours',
  'send.steerTooltipShortcut': 'Rediriger le tour en cours ({shortcut})',
  'send.queueTooltip': 'Mettre le message en file d’attente',
  'send.queueTooltipShortcut':
    'Mettre le message en file d’attente ({shortcut})',
  'general.claudeSettingsDefault': 'Réglages de Claude (par défaut)',
  'general.autoTunedForModel': 'Auto (adapté au modèle)',
  'general.codexSettingsDefault': 'Réglages de Codex (par défaut)',
  'general.on': 'Activé',
  'general.off': 'Désactivé',
  'general.noRemoteJeanServerIs': 'Aucun serveur Jean distant n’est connecté.',
  'general.cliDefaultNoModel': 'CLI par défaut (sans --model)',
  'general.authCheckTimedOutTry':
    'La vérification de l’authentification a expiré. Réessayez ou lancez la connexion manuellement.',
  'general.authCheckTimedOutTry2':
    'La vérification de l’authentification a expiré. Réessayez ou lancez `grok login` manuellement.',
  'general.authCheckTimedOutTry3':
    'La vérification de l’authentification a expiré. Réessayez ou lancez `kimi login` manuellement.',
  'general.authCheckTimedOutTry4':
    'La vérification de l’authentification a expiré. Réessayez ou lancez `devin auth login` manuellement.',
  'general.failedToPrepareCursorAgent':
    'Impossible de préparer la commande d’installation de Cursor Agent',
  'general.enablesGitlabIssuesAndMerge':
    'Active les tickets et les demandes de fusion GitLab',
  'general.optionalEnablesGitlabIssuesAnd':
    'Facultatif : active les tickets et les demandes de fusion GitLab',
  'general.codexSandboxRequiresBubblewrapInstall':
    'Le bac à sable de Codex nécessite bubblewrap. Installez-le avec : sudo apt install bubblewrap',
  'general.runSelfUpdate': 'Lancer la mise à jour automatique',
  'general.runs': 'Exécutions',
  'general.maxAgentTurns': 'Nombre max de tours de l’agent',
  'general.commandCodeStopsARun':
    'Command Code arrête une exécution après ce nombre de tours. Augmentez-le pour les longues tâches. Par défaut : 30.',
  'general.commandCodeMaxAgentTurns':
    'Nombre max de tours de l’agent Command Code',
  'general.defaultModel': 'Modèle par défaut',
  'general.model': 'Modèle',
  'general.thinking': 'Réflexion',
  'general.effort': 'Effort',
  'general.chromeBrowserIntegration': 'Intégration du navigateur Chrome',
  'general.browserAutomationThroughTheChrome':
    'Automatisation du navigateur via l’extension Chrome',
  'general.steerRunningTurn': 'Rediriger le tour en cours',
  'general.sendNewPromptsIntoThe':
    'Envoyer les nouveaux prompts dans le tour en cours',
  'general.landsAtTheNextTool':
    'Pris en compte au prochain appel d’outil au lieu d’être mis en file d’attente. macOS/Linux uniquement ; s’applique aux nouvelles exécutions.',
  'general.autoCompactWindow': 'Fenêtre de compactage automatique',
  'general.contextSizeThatTriggersAuto':
    'Taille de contexte qui déclenche le compactage automatique',
  'general.passedAsAutocompactAppliesFrom':
    'Transmis via --autocompact. S’applique dès le message suivant, y compris dans les sessions en cours. Une variable d’environnement CLAUDE_CODE_AUTO_COMPACT_WINDOW est prioritaire.',
  'general.reasoningEffort': 'Effort de raisonnement',
  'general.modelVerbosity': 'Verbosité du modèle',
  'general.howMuchTextCodexWrites':
    'Quantité de texte que Codex écrit pendant son travail',
  'general.goalExecutionMode': 'Mode d’exécution des objectifs',
  'general.modeForCodexAndClaude':
    'Mode des exécutions /goal de Codex et de Claude',
  'general.autoAcceptEditsLegacyBuild':
    'Accepter les modifications automatiquement / ancien mode Build',
  'general.fullAccess': 'Accès complet',
  'general.injectNewPromptsIntoThe':
    'Injecter les nouveaux prompts dans le tour en cours au lieu de les mettre en file d’attente',
  'general.autoCompactLimit': 'Limite de compactage automatique',
  'general.setsModelAutoCompactToken':
    'Définit model_auto_compact_token_limit pour les fils Codex de Jean. S’applique dès le message suivant. Une valeur supérieure à la fenêtre de contexte du modèle reste sans effet.',
  'general.selectOpencodeModel': 'Sélectionner le modèle OpenCode',
  'general.searchModels': 'Rechercher un modèle...',
  'general.noModelsFound': 'Aucun modèle trouvé.',
  'general.autoCompact': 'Compactage automatique',
  'general.compactTheSessionWhenThe':
    'Compacter la session quand le contexte est plein',
  'general.setsCompactionAutoThroughOpencode':
    'Définit compaction.auto via OPENCODE_CONFIG_CONTENT. S’applique au prochain démarrage du serveur OpenCode par Jean (une fois toutes les sessions OpenCode inactives). Sans effet sur un serveur OpenCode que Jean n’a pas démarré.',
  'general.selectCursorModel': 'Sélectionner le modèle Cursor',
  'general.fromTheActivePiProvider':
    'Depuis le fournisseur PI actif. Utilisez « Se reconnecter » pour le changer.',
  'general.selectPiModel': 'Sélectionner le modèle PI',
  'general.compactTheSessionWhenThe2':
    'Compacter la session quand le contexte est presque plein',
  'general.sentAsSetAutoCompaction':
    'Envoyé via set_auto_compaction avant chaque message. PI enregistre la valeur dans ses réglages globaux ; elle s’applique donc aussi hors de Jean. macOS et Linux uniquement.',
  'general.piOwnsAgentPolicy': 'PI gère la politique de l’agent',
  'general.keepPiSOwnTools':
    'Conserver les outils, extensions et instructions propres à PI',
  'general.jeanOnlySendsPromptsAnd':
    'Jean se limite à envoyer les prompts et à afficher les événements. Il n’injecte ni liste d’outils autorisés ni prompt système.',
  'general.enablesDevinAiSessionsThrough':
    'Active les sessions Devin AI via le serveur ACP de la CLI Devin.',
  'general.installTheOfficialDevinCli':
    'Installez la CLI officielle de Devin, puis connectez-vous avec votre compte Devin.',
  'general.devinCliModelForAi': 'Modèle de la CLI Devin pour l’assistance IA',
  'general.notSupportedYetPromptsQueue':
    'Pas encore pris en charge ; les prompts sont mis en file d’attente pendant que Devin travaille',
  'general.defaults': 'Valeurs par défaut',
  'general.defaultBackend': 'Backend par défaut',
  'general.cliAndProviderToUse':
    'CLI et fournisseur à utiliser pour les nouvelles sessions',
  'general.defaultPermissions': 'Permissions par défaut',
  'general.permissionPolicyForNewSessions':
    'Politique de permissions des nouvelles sessions',
  'general.planModeIsOptIn':
    'Le mode Plan s’active session par session ; ce n’est pas une valeur par défaut.',
  'general.legacyBuild': 'Ancien mode Build',
  'general.supervised': 'Supervisé',
  'general.autoAcceptEdits': 'Accepter les modifications automatiquement',
  'general.editor': 'Éditeur',
  'general.appToOpenWorktreesIn': 'Application d’ouverture des worktrees',
  'general.appToOpenTerminalsIn': 'Application d’ouverture des terminaux',
  'general.openIn': 'Ouvrir dans',
  'general.defaultAppForOpenButton': 'Application par défaut du bouton Ouvrir',
  'general.newSession': 'Nouvelle session',
  'general.defaultActionForCmdT': 'Action par défaut de CMD+T',
  'general.notifications': 'Notifications',
  'general.desktopNotifications': 'Notifications du bureau',
  'general.bannerWhenASessionNeeds':
    'Bannière quand une session a besoin de vous ou se termine',
  'general.shownOnlyWhileJeanIs':
    'Affichée uniquement quand Jean est en arrière-plan.',
  'general.webAccessSounds': 'Sons de l’accès web',
  'general.browserAndMobileWebAccess':
    'Accès web par navigateur et mobile uniquement',
  'general.turnOffToKeepPhone':
    'Désactivez pour ne pas interrompre la musique du téléphone.',
  'general.playJeanSoundsInWeb': 'Jouer les sons de Jean dans l’accès web',
  'general.waitingSound': 'Son d’attente',
  'general.playWhenSessionNeedsYour':
    'Joué quand une session attend votre réponse',
  'general.reviewSound': 'Son de revue',
  'general.playWhenSessionFinishes': 'Joué quand une session se termine',
  'general.showFullFilePaths': 'Afficher les chemins complets',
  'general.showRelativePathsInFile':
    'Afficher les chemins relatifs dans les badges de mention de fichier',
  'general.spellcheck': 'Correcteur orthographique',
  'general.enableSpellcheckInTheChat':
    'Activer la correction orthographique dans la saisie du chat',
  'general.autoGenerate': 'Génération automatique',
  'general.branchNames': 'Noms de branche',
  'general.generateBranchNamesFromYour':
    'Générer les noms de branche à partir de votre premier message',
  'general.sessionNames': 'Noms de session',
  'general.generateSessionNamesFromYour':
    'Générer les noms de session à partir de votre premier message',
  'general.autoPullBaseBranch': 'Pull automatique de la branche de base',
  'general.pullTheLatestChangesBefore':
    'Récupérer les dernières modifications avant de créer un worktree',
  'general.deleteWorktreeWhenPrIs':
    'Supprimer le worktree à la fusion de la PR',
  'general.removeTheWorktreeAfterIts':
    'Supprimer le worktree une fois sa pull request fusionnée',
  'general.baseSessionsAreKeptOnly':
    'Les sessions de base sont conservées : seul le lien vers la PR fusionnée est retiré.',
  'general.browser': 'Navigateur',
  'general.thisBrowser': 'Ce navigateur',
  'general.youAreSignedInTo':
    'Vous êtes connecté à ce serveur Jean avec un jeton d’accès conservé dans ce navigateur.',
  'general.forgetsTheTokenOnThis':
    'Oublie le jeton sur cet appareil uniquement',
  'general.theServerKeepsRunningAnd':
    'Le serveur continue de tourner et vos autres appareils restent connectés.',
  'general.signOut': 'Se déconnecter',
  'general.advanced': 'Avancé',
  'general.keepAiServersWarm': 'Garder les serveurs IA actifs',
  'general.keepCodexAndOpencodeRunning':
    'Garder Codex et OpenCode actifs pendant 10 minutes',
  'general.followUpPromptsStartFaster':
    'Les prompts suivants démarrent plus vite.',
  'general.planApproval': 'Approbation du plan',
  'general.overridesWhenApprovingAPlan':
    'Remplace les réglages à l’approbation d’un plan',
  'general.backendModelThinkingAndEffort':
    'Backend, modèle, réflexion et effort utilisés quand vous approuvez un plan avec les permissions sélectionnées.',
  'general.default': 'Par défaut',
  'general.defaultThinking': 'Réflexion par défaut',
  'general.defaultReasoning': 'Raisonnement par défaut',
  'general.fullAccessPlanApproval': 'Approbation du plan en accès complet',
  'general.overridesWhenApprovingWithFull':
    'Remplace les réglages à l’approbation en accès complet',
  'general.backendModelThinkingAndEffort2':
    'Backend, modèle, réflexion et effort utilisés quand vous approuvez un plan avec l’accès complet.',
  'general.autoUpdateAiBackends': 'Mise à jour automatique des backends IA',
  'general.installCliAndAgentBrowser':
    'Installer les mises à jour de la CLI et d’Agent Browser en arrière-plan',
  'general.debugMode': 'Mode débogage',
  'general.showTheSessionDebugPanel':
    'Afficher le panneau de débogage de la session',
  'general.applicationLogs': 'Journaux de l’application',
  'general.openTheLogDirectory': 'Ouvrir le dossier des journaux',
  'general.showLogs': 'Afficher les journaux',
  'general.jeanClient': 'Client Jean',
  'general.loading': 'Chargement…',
  'general.sourceCommitUsedForThis': 'Commit source utilisé pour ce build',
  'general.theJeanManagedBinaryWill':
    'Le binaire géré par Jean sera supprimé et la source passera sur le PATH système. Vous pourrez le réinstaller plus tard depuis cette page.',
  'general.theJeanManagedBinaryWill2':
    'Le binaire géré par Jean sera supprimé. Aucune version n’a été détectée dans le PATH système : ce backend sera indisponible tant que vous ne l’aurez pas réinstallé.',
  'general.cancel': 'Annuler',
  'general.deleting': 'Suppression...',
  'general.delete': 'Supprimer',
  'general.gitFound': 'git trouvé',
  'general.gitNotFoundInWsl': 'git introuvable dans WSL',
  'general.useWsl': 'Utiliser WSL',
  'general.routeCommandsThroughWindowsSubsystem':
    'Exécuter les commandes via le sous-système Windows pour Linux',
  'general.distribution': 'Distribution',
  'general.selectYourWslDistribution': 'Sélectionnez votre distribution WSL',
  'general.loading2': 'Chargement...',
  'general.checkingForGit': 'Recherche de git...',
  'general.gitNotFoundInstallIt':
    'git introuvable. Installez-le dans WSL : sudo apt install git',
  'general.failedToCheckWslDistro':
    'Impossible de vérifier la distribution WSL',
  'general.selectDistro': 'Sélectionner une distribution',
  'general.cliToolsMustBeInstalled':
    'Les outils CLI doivent être installés dans votre distribution WSL.',
  'general.backendSettingsDefault': 'Réglages de {backend} (par défaut)',
  'general.removingManaged': 'Suppression de {name} géré par Jean...',
  'general.managedRemovedUsingPath':
    '{name} géré par Jean supprimé. Utilisation du PATH système.',
  'general.managedRemovedNoPath':
    '{name} géré par Jean supprimé. Aucune version trouvée dans le PATH système : {name} indisponible tant qu’il n’est pas réinstallé.',
  'general.failedToRemove': 'Impossible de supprimer {name} : {error}',
  'general.modelLabelDefault': '{label} (par défaut)',
  'general.routedVia': 'Routé via {provider}',
  'general.alreadyAuthenticated': '{name} est déjà authentifié',
  'general.failedToOpenLogs': 'Impossible d’ouvrir les journaux : {error}',
  'general.jeanServerPrefix': '· Serveur Jean',
  'general.deleteManagedTitle': 'Supprimer {name} géré par Jean ?',
  'cli.installHintBefore': 'Installez-le avec Jean ou ajoutez',
  'cli.installHintAfter': 'à votre PATH.',
  'cli.source': 'Source',
  'cli.systemPath': 'PATH système',
  'cli.notInstalled': 'Non installé',
  'cli.version': 'Version',
  'cli.status': 'État',
  'cli.installed': 'Installé',
  'cli.uninstall': 'Désinstaller',
  'cli.installing': 'Installation…',
  'cli.install': 'Installer',
  'cli.pathCopied': 'Chemin copié dans le presse-papiers',
  'cli.updating': 'Mise à jour…',
  'cli.updateTo': 'Mettre à jour vers {version}',
  'cli.upToDate': 'À jour',
  'cli.changeVersion': 'Changer de version',
  'cli.managedHint':
    'Jean installe et met à jour une version isolée de {name}.',
  'cli.notOnPath': 'Aucun {name} dans le PATH',
  'cli.sourceAria': 'Source de {name}',
  'cli.jeanManaged': 'Géré par Jean',
  'cli.notFound': 'introuvable',
  'cli.checking': 'Vérification...',
  'cli.signedIn': 'Connecté',
  'cli.signInAgain': 'Se reconnecter',
  'cli.signIn': 'Se connecter',
  'cli.authTimedOutBefore':
    'La vérification de l’authentification a expiré. Réessayez ou lancez',
  'cli.authTimedOutAfter': 'manuellement.',
  'cli.retrying': 'Nouvel essai…',
  'cli.retry': 'Réessayer',
  'cli.notAuthenticated': 'Non authentifié',
  'settings.about': 'À propos de « {label} »',
  'settings.thisSetting': 'ce réglage',
  'appearance.couldNotImportTheme': 'Impossible d’importer le thème',
  'appearance.couldNotReadClipboard': 'Impossible de lire le presse-papiers',
  'appearance.clipboardIsEmpty': 'Le presse-papiers est vide',
  'appearance.copyTheThemeJsonThen':
    'Copiez le JSON du thème, puis cliquez sur Coller.',
  'appearance.couldNotCopyTheme': 'Impossible de copier le thème',
  'appearance.windowTransparencyWasNotApplied':
    'La transparence de la fenêtre n’a pas été appliquée ni annulée',
  'appearance.windowTransparencyWasNotApplied2':
    'La transparence de la fenêtre n’a pas été appliquée',
  'appearance.theme': 'Thème',
  'appearance.colorTheme': 'Thème de couleurs',
  'appearance.chooseYourPreferredColorScheme':
    'Choisissez votre jeu de couleurs préféré',
  'appearance.selectTheme': 'Sélectionner un thème',
  'appearance.light': 'Clair',
  'appearance.dark': 'Sombre',
  'appearance.system': 'Système',
  'appearance.customTheme': 'Thème personnalisé',
  'appearance.presetOrImportedJeanVs':
    'Thème prédéfini, ou thème Jean, VS Code ou T3 Code importé, qui recolore les modes clair et sombre',
  'appearance.none': 'Aucun',
  'appearance.presets': 'Thèmes prédéfinis',
  'appearance.import': 'Importer',
  'appearance.paste': 'Coller',
  'appearance.export': 'Exporter',
  'appearance.remove': 'Retirer',
  'appearance.syntaxThemeDark': 'Thème de syntaxe (sombre)',
  'appearance.highlightingThemeForCodeIn':
    'Thème de coloration du code en mode sombre',
  'appearance.syntaxThemeLight': 'Thème de syntaxe (clair)',
  'appearance.highlightingThemeForCodeIn2':
    'Thème de coloration du code en mode clair',
  'appearance.windowTransparency': 'Transparence de la fenêtre',
  'appearance.translucentWindowWithDesktopBlur':
    'Fenêtre translucide avec flou du bureau',
  'appearance.usesSignificantGpuAndCan':
    'Sollicite beaucoup le GPU et peut adoucir le texte sur les écrans externes.',
  'appearance.finishedSessionAnimation': 'Animation de session terminée',
  'appearance.bellAnimationOnTheFinished':
    'Animation de cloche sur le badge des sessions terminées dans la barre de titre',
  'appearance.terminalBackground': 'Fond du terminal',
  'appearance.pickABackgroundColorFor':
    'Choisissez une couleur de fond pour le panneau du terminal',
  'appearance.select': 'Sélectionner',
  'appearance.customTerminalColor': 'Couleur de terminal personnalisée',
  'appearance.chooseAnyColorYouLike':
    'Choisissez la couleur de votre choix pour le fond du terminal',
  'appearance.pickTerminalBackgroundColor':
    'Choisir la couleur de fond du terminal',
  'appearance.fonts': 'Polices',
  'appearance.uiFont': 'Police de l’interface',
  'appearance.fontForInterfaceText': 'Police du texte de l’interface',
  'appearance.selectFont': 'Sélectionner une police',
  'appearance.chatFont': 'Police du chat',
  'appearance.fontForChatMessages': 'Police des messages du chat',
  'appearance.fontWeight': 'Graisse de la police',
  'appearance.textWeightForUiAnd': 'Graisse du texte de l’interface et du chat',
  'appearance.lightSoftensEmphasisForLong':
    '« Léger » adoucit l’emphase pour une lecture longue, surtout en mode sombre.',
  'appearance.selectWeight': 'Sélectionner une graisse',
  'appearance.fontPreviewUi':
    'Interface : Projets · Sessions · Réglages — 0123456789',
  'appearance.fontPreviewChat':
    'Chat : question et réponse, `code` — 0123456789',
  'appearance.themeColours': 'Couleurs par zone',
  'appearance.themeColoursDescription':
    'Choisis un élément, puis règle-le avec les curseurs. L’aperçu et Jean changent en direct ; le thème est enregistré quand tu relâches un curseur.',
  'appearance.customiseColours': 'Personnaliser les couleurs',
  'appearance.myTheme': 'Mon thème',
  'appearance.colourGroupGeneral': 'Général',
  'appearance.colourGroupLeft': 'Barre de gauche',
  'appearance.colourGroupRight': 'Panneau de droite',
  'appearance.colourGroupTabs': 'Onglets',
  'appearance.colourGroupChat': 'Chat',
  'appearance.colourGroupLogos': 'Logos',
  'appearance.colourHue': 'Teinte',
  'appearance.colourSaturation': 'Saturation',
  'appearance.colourLightness': 'Luminosité',
  'appearance.colourReset': 'Par défaut',
  'appearance.colourOwn': 'réglée par ce thème',
  'appearance.colourDefault': 'par défaut',
  'appearance.previewProjects': 'Projets',
  'appearance.previewSession': 'Session',
  'appearance.previewSecondary': 'Texte secondaire',
  'appearance.previewTabActive': 'Onglet actif',
  'appearance.previewTabOther': 'Onglet',
  'appearance.previewQuestion': 'Ta question',
  'appearance.previewAnswer': 'La réponse de l’IA, avec du code',
  'appearance.previewFiles': 'Fichiers',
  'appearance.previewTerminal': 'Terminal',
  'appearance.colour.background': 'Fond',
  'appearance.colour.foreground': 'Texte',
  'appearance.colour.muted': 'Fonds secondaires',
  'appearance.colour.accent': 'Mise en avant',
  'appearance.colour.border': 'Bordures',
  'appearance.colour.primary': 'Couleur principale',
  'appearance.colour.left-background': 'Fond (gauche)',
  'appearance.colour.left-foreground': 'Texte (gauche)',
  'appearance.colour.left-muted-foreground': 'Texte secondaire (gauche)',
  'appearance.colour.left-muted': 'Fonds secondaires (gauche)',
  'appearance.colour.left-accent': 'Mise en avant (gauche)',
  'appearance.colour.left-accent-foreground': 'Texte mis en avant (gauche)',
  'appearance.colour.left-border': 'Bordures (gauche)',
  'appearance.colour.right-background': 'Fond (droite)',
  'appearance.colour.right-foreground': 'Texte (droite)',
  'appearance.colour.right-muted-foreground': 'Texte secondaire (droite)',
  'appearance.colour.right-muted': 'Fonds secondaires (droite)',
  'appearance.colour.right-accent': 'Mise en avant (droite)',
  'appearance.colour.right-accent-foreground': 'Texte mis en avant (droite)',
  'appearance.colour.right-border': 'Bordures (droite)',
  'appearance.colour.tab-foreground': 'Texte des onglets',
  'appearance.colour.tab-active-background': 'Fond de l’onglet actif',
  'appearance.colour.tab-active-foreground': 'Texte de l’onglet actif',
  'appearance.colour.question-background': 'Fond des questions',
  'appearance.colour.question-foreground': 'Texte des questions',
  'appearance.colour.answer-foreground': 'Texte des réponses',
  'appearance.colour.code-background': 'Fond du code',
  'appearance.colour.code-foreground': 'Texte du code',
  'appearance.colour.logo': 'Logos des agents',
  'appearance.colourGroupStatus': 'Statut des sessions',
  'appearance.colour.status-running': 'En cours',
  'appearance.colour.status-waiting': 'En attente de toi',
  'appearance.colour.status-done': 'Terminé / à relire',
  'appearance.colour.status-error': 'Erreur',
  'appearance.colour.status-idle': 'Inactif',
  'appearance.icons': 'Icônes',
  'appearance.logoStyle': 'Logos des agents',
  'appearance.logoStyleDescription':
    'Une couleur suit le thème ; couleurs officielles reprend la palette de chaque marque',
  'appearance.logoStyleMono': 'Une couleur',
  'appearance.logoStyleBrand': 'Couleurs officielles',
  'appearance.fileIconStyle': 'Icônes de fichiers et dossiers',
  'appearance.fileIconStyleDescription':
    'Colorées par type : icônes façon VS Code (Material Icon Theme)',
  'appearance.fileIconStyleMono': 'Une couleur',
  'appearance.fileIconStyleVscode': 'Colorées par type',
  'appearance.statusIconStyle': 'Statut des sessions',
  'appearance.statusIconStyleDescription':
    'Points, ou icônes : rond qui tourne, pulsation, coche et marque d’erreur',
  'appearance.statusIconStyleDots': 'Points',
  'appearance.statusIconStyleIcons': 'Icônes',
  'appearance.projectColorsAuto': 'Couleurs automatiques des projets',
  'appearance.projectColorsAutoDescription':
    'Les projets et dossiers sans couleur choisie en reçoivent une selon leur nom',
  'appearance.iconsPreview': 'Aperçu',
  'projectSettings.colour': 'Couleur',
  'projectSettings.colourDescription':
    'Tuile et icône de dossier dans la barre de gauche',
  'projectSettings.colourNone': 'Aucune',
  'appearance.scaling': 'Mise à l’échelle',
  'appearance.uiFontScaling': 'Taille de la police de l’interface',
  'appearance.increaseOrDecreaseTheSize':
    'Augmenter ou réduire la taille de la police de l’interface',
  'appearance.chatFontScaling': 'Taille de la police du chat',
  'appearance.increaseOrDecreaseTheSize2':
    'Augmenter ou réduire la taille de la police du chat',
  'appearance.syncDesktopAndMobileScaling':
    'Synchroniser l’échelle du bureau et du mobile',
  'appearance.desktopZoomLevel': 'Niveau de zoom du bureau',
  'appearance.interfaceSizeOnThisDevice':
    'Taille de l’interface sur cet appareil uniquement',
  'appearance.mobileZoomLevel': 'Niveau de zoom mobile',
  'appearance.syncedWithTheDesktopZoom':
    'Synchronisé avec le niveau de zoom du bureau',
  'appearance.adjustTheInterfaceSizeOn':
    'Ajuster la taille de l’interface sur cet appareil (non partagé avec les clients distants)',
  'appearance.importedTheme': 'Thème « {name} » importé',
  'appearance.importedThemes': '{count} thèmes importés',
  'appearance.copiedTheme': 'Thème « {name} » copié en JSON',
  'appearance.zoomHelp':
    'Vous pouvez changer le niveau de zoom avec {mod} +/- et rétablir le zoom par défaut avec {mod}+0. Sur les écrans externes, privilégiez 100 % pour un texte plus net ; un zoom différent de 100 % peut paraître flou sur les écrans 1×.',
  'appearance.terminalAuto': 'Auto',
  'appearance.customColor': 'Couleur personnalisée',
  'appearance.weightLight': 'Léger',
  'appearance.weightNormal': 'Normal',
  'appearance.weightMedium': 'Moyen',
  'appearance.systemDefault': 'Par défaut du système',
  'simpleTask.label': 'Nouvelle tâche',
  'simpleTask.placeholder': 'Décris la tâche à réaliser',
  'simpleTask.engine': 'Moteur',
  'simpleTask.submit': 'Lancer la tâche',
  'simpleTask.startFailed': 'La tâche n’a pas pu démarrer',
  'counters.tab': 'Compteurs',
  'counters.account': 'Compte',
  'counters.limit': 'Limite',
  'counters.used': 'Utilisé',
  'counters.remaining': 'Reste',
  'counters.reset': 'Remise à zéro',
  'counters.refresh': 'Actualiser',
  'counters.unavailable': 'Indisponible',
  'counters.loading': 'Chargement',
  'counters.week': 'Semaine',
  'counters.session': 'Session',
  'counters.credits': 'Crédits',
  'tasks.tab': 'Tâches',
  'tasks.target': 'Cible',
  'tasks.targetBase': 'base (main)',
  'tasks.noAuthorSession':
    'Aucune session parente : nouvelle session sans retour du résultat',
  'tasks.runFailed': 'Échec de la tâche « {label} »',
  'tasks.other': 'Autres',
  'tasks.empty': 'Aucun bouton de tâche configuré.',
  'tasks.noProject': 'Sélectionne un projet pour lancer des tâches.',
}
