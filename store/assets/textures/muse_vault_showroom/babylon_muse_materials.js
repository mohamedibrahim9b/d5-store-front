// Drop-in Babylon.js / Muse PBR Material & Lightmap Factory
export function createVaultBoutiqueMaterials(scene, basePath = "assets/textures/muse_vault_showroom/") {
  const cache = new Map();
  const loadTex = (rel, { u = 1, v = 1, uv = 0, clamp = false } = {}) => {
    const key = `${rel}|${u}|${v}|${uv}|${clamp}`;
    if (cache.has(key)) return cache.get(key);
    const t = new BABYLON.Texture(basePath + rel, scene, false, true, BABYLON.Texture.TRILINEAR_SAMPLINGMODE);
    t.anisotropicFilteringLevel = 4;
    t.uScale = u;
    t.vScale = v;
    t.coordinatesIndex = uv;
    if (clamp) {
      t.wrapU = BABYLON.Texture.CLAMP_ADDRESSMODE;
      t.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
    }
    cache.set(key, t);
    return t;
  };

  const envTex = new BABYLON.EquiRectangularCubeTexture(
    basePath + "12_env_ibl/warm_vault_boutique_env.jpg", scene, 256, false, true
  );
  scene.environmentTexture = envTex;
  scene.environmentIntensity = 0.92;

  const pbr = (name, cfg) => {
    const m = new BABYLON.PBRMaterial(name, scene);
    const [u, v] = cfg.scale || [1, 1];
    m.albedoTexture = loadTex(cfg.albedo, { u, v });
    if (cfg.normal) {
      m.bumpTexture = loadTex(cfg.normal, { u, v });
      m.bumpTexture.level = cfg.bump ?? 0.2;
    }
    if (cfg.rough) {
      m.metallicTexture = loadTex(cfg.rough, { u, v });
      m.useRoughnessFromMetallicTextureGreen = true;
      m.useMetallnessFromMetallicTextureBlue = false;
    }
    if (cfg.lightmap) {
      m.lightmapTexture = loadTex(cfg.lightmap, { uv: 1, clamp: true });
      m.useLightmapAsShadowmap = true;
    }
    m.metallic = cfg.metallic ?? 0.0;
    m.roughness = cfg.roughness ?? 0.7;
    m.environmentIntensity = cfg.envInt ?? 1.0;
    m.maxSimultaneousLights = 2;
    return m;
  };

  const vaultCeilingMat = pbr("vault_ceiling_mat", {
    albedo: "01_ceiling_plaster/vault_plaster_albedo.jpg",
    normal: "01_ceiling_plaster/vault_plaster_normal.png",
    rough: "01_ceiling_plaster/vault_plaster_roughness.jpg",
    lightmap: "11_baked_lighting_uv2/vault_ceiling_lightmap.jpg",
    metallic: 0.0, roughness: 0.86, bump: 0.16, scale: [4, 6]
  });

  const outerLimewashMat = pbr("outer_limewash_mat", {
    albedo: "02_walls_limewash/limewash_sand_albedo.jpg",
    normal: "02_walls_limewash/limewash_sand_normal.png",
    rough: "02_walls_limewash/limewash_sand_roughness.jpg",
    metallic: 0.0, roughness: 0.82, bump: 0.22, scale: [5, 2]
  });

  const rearMarbleWallMat = pbr("rear_marble_wall_mat", {
    albedo: "03_rear_and_plinth_marble/caramel_marble_albedo.jpg",
    normal: "03_rear_and_plinth_marble/caramel_marble_normal.png",
    rough: "03_rear_and_plinth_marble/caramel_marble_roughness.jpg",
    lightmap: "11_baked_lighting_uv2/rear_marble_wall_lightmap.jpg",
    metallic: 0.0, roughness: 0.28, bump: 0.16, envInt: 1.05, scale: [2.2, 1.4]
  });

  const islandPlinthMarbleMat = pbr("island_plinth_marble_mat", {
    albedo: "03_rear_and_plinth_marble/caramel_marble_albedo.jpg",
    normal: "03_rear_and_plinth_marble/caramel_marble_normal.png",
    rough: "03_rear_and_plinth_marble/caramel_marble_roughness.jpg",
    metallic: 0.0, roughness: 0.26, bump: 0.16, envInt: 1.08, scale: [1.5, 1.0]
  });

  const limestoneFloorMat = pbr("limestone_floor_mat", {
    albedo: "04_floor_cream_limestone/cream_limestone_floor_albedo.jpg",
    normal: "04_floor_cream_limestone/cream_limestone_floor_normal.png",
    rough: "04_floor_cream_limestone/cream_limestone_floor_roughness.jpg",
    lightmap: "11_baked_lighting_uv2/floor_ao_lightmap.jpg",
    metallic: 0.0, roughness: 0.23, bump: 0.10, envInt: 1.12, scale: [5, 8]
  });

  const flutedTravertineMat = pbr("fluted_travertine_mat", {
    albedo: "05_fluted_travertine_niches/fluted_travertine_albedo.jpg",
    normal: "05_fluted_travertine_niches/fluted_travertine_normal.png",
    rough: "05_fluted_travertine_niches/fluted_travertine_roughness.jpg",
    metallic: 0.0, roughness: 0.68, bump: 0.55, scale: [1.2, 2.0]
  });

  const alcoveInteriorMat = pbr("alcove_interior_mat", {
    albedo: "06_alcove_interior_draped_stone/alcove_draped_stone_albedo.jpg",
    normal: "06_alcove_interior_draped_stone/alcove_draped_stone_normal.png",
    rough: "06_alcove_interior_draped_stone/alcove_draped_stone_roughness.jpg",
    lightmap: "11_baked_lighting_uv2/alcove_cove_lightmap.jpg",
    metallic: 0.0, roughness: 0.72, bump: 0.35, scale: [1.5, 1.5]
  });

  const antiqueGoldMat = pbr("antique_gold_mat", {
    albedo: "07_metal_antique_champagne_gold/antique_gold_albedo.jpg",
    normal: "07_metal_antique_champagne_gold/antique_gold_normal.png",
    rough: "07_metal_antique_champagne_gold/antique_gold_roughness.jpg",
    metallic: 0.88, roughness: 0.24, bump: 0.14, envInt: 1.18, scale: [2, 2]
  });

  const darkBronzeMat = pbr("dark_bronze_mat", {
    albedo: "08_metal_dark_bronze_accent/dark_bronze_albedo.jpg",
    normal: "08_metal_dark_bronze_accent/dark_bronze_normal.png",
    rough: "08_metal_dark_bronze_accent/dark_bronze_roughness.jpg",
    metallic: 0.82, roughness: 0.32, bump: 0.16, envInt: 1.1, scale: [2, 2]
  });

  const benchBoucleMat = pbr("bench_boucle_mat", {
    albedo: "09_bench_oatmeal_boucle/bench_boucle_albedo.jpg",
    normal: "09_bench_oatmeal_boucle/bench_boucle_normal.png",
    rough: "09_bench_oatmeal_boucle/bench_boucle_roughness.jpg",
    metallic: 0.0, roughness: 0.92, bump: 0.44, scale: [3, 2]
  });

  const warmLedMat = new BABYLON.StandardMaterial("warm_led_mat", scene);
  warmLedMat.disableLighting = true;
  warmLedMat.emissiveColor = BABYLON.Color3.FromHexString("#FFF2D6");

  const contactShadowMat = new BABYLON.StandardMaterial("contact_shadow_mat", scene);
  contactShadowMat.disableLighting = true;
  contactShadowMat.diffuseTexture = loadTex("11_baked_lighting_uv2/contact_shadow_rect.png", { clamp: true });
  contactShadowMat.diffuseTexture.hasAlpha = true;
  contactShadowMat.useAlphaFromDiffuseTexture = true;
  contactShadowMat.disableDepthWrite = true;
  contactShadowMat.zOffset = -2;
  contactShadowMat.alpha = 0.55;

  const sconceGlowMat = new BABYLON.StandardMaterial("sconce_glow_mat", scene);
  sconceGlowMat.disableLighting = true;
  sconceGlowMat.emissiveTexture = loadTex("11_baked_lighting_uv2/sconce_glow_soft.png", { clamp: true });
  sconceGlowMat.opacityTexture = sconceGlowMat.emissiveTexture;
  sconceGlowMat.alphaMode = BABYLON.Engine.ALPHA_ADD;
  sconceGlowMat.disableDepthWrite = true;
  sconceGlowMat.alpha = 0.38;
  sconceGlowMat.backFaceCulling = false;

  return {
    envTex, vaultCeilingMat, outerLimewashMat, rearMarbleWallMat, islandPlinthMarbleMat,
    limestoneFloorMat, flutedTravertineMat, alcoveInteriorMat, antiqueGoldMat,
    darkBronzeMat, benchBoucleMat, warmLedMat, contactShadowMat, sconceGlowMat
  };
}
