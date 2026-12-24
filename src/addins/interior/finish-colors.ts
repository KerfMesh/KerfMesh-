// Unlit base swatches shared with the software renderer.
export const finishes={
 Walnut:0x835139,Oak:0xc29464,Stone:0xddd6c9,Leather:0xb26e45,Sage:0x71806a,Linen:0xd8c9b1
}
export type Finish=keyof typeof finishes
export const swatch=(key:Finish)=>'#'+finishes[key].toString(16).padStart(6,'0')
