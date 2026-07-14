export interface LeonardoPageState {
  url: string;
  isLeonardoDomain: boolean;
  hasPromptInput: boolean;
  hasGenerateButton: boolean;
  isGenerateButtonEnabled: boolean;
  hasBlockingModal: boolean;
  hasCaptcha: boolean;
  hasLoginChallenge: boolean;
  hasInsufficientCreditsWarning: boolean;
  collectionDiagnostics?: {
    requestedCollectionName?: string;
    hasCollectionPicker: boolean;
    hasEtsyFolder: boolean;
    isEtsyFolderExpanded: boolean;
    hasTargetCollection: boolean;
    isTargetCollectionChecked: boolean;
  };
}
