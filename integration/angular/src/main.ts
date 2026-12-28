import { Component, signal } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { loadInk, type InkAsset } from "arabic-ink";
import { ArabicInk } from "arabic-ink/angular";
@Component({
  standalone: true,
  imports: [ArabicInk],
  selector: "app-root",
  template:
    '<h1>@if(asset();as a){<arabic-ink-player [asset]="a" [options]="{progress:0.75}"/>}@else{نكتب بالعربية}</h1>',
})
class App {
  asset = signal<InkAsset | null>(null);
  constructor() {
    loadInk("/primary.json").then((a) => this.asset.set(a));
  }
}
bootstrapApplication(App);
