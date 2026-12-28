declare module "set-cookie-parser" {
    export function splitCookiesString(cookiesString: string | string[]): string[];
}

declare module "crypto-js/md5" {
    function MD5(message: string): { toString(): string };
    export default MD5;
}
