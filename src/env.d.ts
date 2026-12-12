/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    runtime: {
      env: {
        SPACES_INDEX: KVNamespace;
        INDEXER_SECRET?: string;
        ORIANE_API_KEY?: string;
      };
    };
  }
}
