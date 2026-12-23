import { create } from "zustand";

interface UiState {
  isMobileMenuOpen: boolean;
  isLoginModalOpen: boolean;
  loginNotice: string | null;          // e.g. "Your session expired"
  // true only when the modal was opened from the "Proceed to Checkout" button itself — the one case
  // where continuing straight to /checkout after login is actually what the customer was trying to do.
  // Previously this was inferred from "does the cart have items", which fired for ANY login (header,
  // session-expired re-login, etc.) whenever a stale/leftover cart happened to be non-empty.
  loginContinueToCheckout: boolean;
  openLoginModal: (notice?: string, continueToCheckout?: boolean) => void;
  addOnsForProductId: string | null;   // non-null = add-ons drawer open for this product
  openAddOns: (productId: string) => void;
  closeAddOns: () => void;
  toggleMobileMenu: () => void;
  closeMobileMenu: () => void;
  closeLoginModal: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  isMobileMenuOpen: false,
  isLoginModalOpen: false,
  loginNotice: null,
  loginContinueToCheckout: false,
  addOnsForProductId: null,
  openAddOns: (productId) => set({ addOnsForProductId: productId }),
  closeAddOns: () => set({ addOnsForProductId: null }),
  toggleMobileMenu: () => set((s) => ({ isMobileMenuOpen: !s.isMobileMenuOpen })),
  closeMobileMenu: () => set({ isMobileMenuOpen: false }),
  openLoginModal: (notice, continueToCheckout) =>
    set({ isLoginModalOpen: true, loginNotice: typeof notice === "string" ? notice : null, loginContinueToCheckout: !!continueToCheckout }),
  closeLoginModal: () => set({ isLoginModalOpen: false, loginNotice: null, loginContinueToCheckout: false }),
}));
