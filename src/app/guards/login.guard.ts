import { inject } from "@angular/core";
import { Router } from "@angular/router";

export const loginGuard = () => {
    const router = inject(Router);

    if (typeof window !== 'undefined' && window.sessionStorage.getItem('token')) {
        return true;
    }

    router.navigate(['login']);
    return false;
}
