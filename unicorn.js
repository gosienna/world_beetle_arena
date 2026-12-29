// `finish` overrides the material settings. With `metallic` the blue channel of the roughness texture sets where the shell is metal.
function createBeetleShell(THREE, model, name, neck, {metallic = false, ...finish} = {}) {
  const decode = (text, Type) => new Type(Uint8Array.from(atob(text), byte => byte.charCodeAt(0)).buffer)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(decode(model.position, Float32Array), 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(decode(model.normal, Float32Array), 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(decode(model.uv, Float32Array), 2))
  geometry.setIndex(new THREE.BufferAttribute(decode(model.index, Uint16Array), 1))

  const loader = new THREE.TextureLoader()
  function texture(source, colorSpace = THREE.NoColorSpace) {
    const map = loader.load(source)
    map.flipY = false
    map.colorSpace = colorSpace
    map.anisotropy = 4
    return map
  }
  const material = new THREE.MeshPhysicalMaterial({
    map: texture(model.baseColor, THREE.SRGBColorSpace),
    roughnessMap: texture(model.roughness),
    normalMap: texture(model.normalMap),
    roughness: .9,
    metalness: .08,
    clearcoat: .2,
    clearcoatRoughness: .32,
    side: THREE.DoubleSide,
    ...finish
  })
  if (metallic) material.metalnessMap = material.roughnessMap
  const shell = createNeckShell(THREE, geometry, material, neck)
  shell.name = name
  shell.castShadow = shell.receiveShadow = true
  return shell
}
