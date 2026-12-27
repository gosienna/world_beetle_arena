// Long, offset plates follow the trunk. The same grid drives rendering and contact.
const Bark = (() => {
  const extent = 22
  const grid = 1 / 16
  const segments = 2 * extent / grid
  const stride = segments + 1
  const elevations = new Float32Array(stride * stride)
  const exposure = new Float32Array(elevations.length)
  const clamp = value => Math.max(0, Math.min(1, value))
  const smooth = t => t * t * (3 - 2 * t)
  function hash(x, y) {
    let bits = Math.imul(x, 374761393) + Math.imul(y, 668265263)
    bits = Math.imul(bits ^ (bits >>> 13), 1274126177)
    return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296
  }
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y)
    const u = smooth(x - i), v = smooth(y - j)
    return (1-v) * ((1-u)*hash(i,j) + u*hash(i+1,j))
         + v * ((1-u)*hash(i,j+1) + u*hash(i+1,j+1))
  }
  // Distance to a boundary between two neighboring bark plates.
  function plate(x, z) {
    let first = Infinity, second = Infinity
    for (let i = Math.floor(x)-1; i <= Math.floor(x)+1; i++) {
      for (let j = Math.floor(z)-1; j <= Math.floor(z)+1; j++) {
        const dx = x - i - .16 - .68 * hash(i, j)
        const dz = z - j - .16 - .68 * hash(j+113, i)
        const d = dx*dx + dz*dz
        if (d < first) {
          second = first
          first = d
        } else if (d < second) second = d
      }
    }
    return Math.sqrt(second) - Math.sqrt(first)
  }
  for (let row = 0; row < stride; row++) {
    const z = row * grid - extent
    for (let col = 0; col < stride; col++) {
      const x = col * grid - extent, index = row * stride + col
      const grain = noise(x*9, z*2.7)
      const u = x + .91*noise(x*.49,z*.37) + .21*noise(x*1.6,z*1.25) + .064*grain
      const v = z + .46*noise(x*1.9,z*.65) + .16*noise(x*5,z*3)
      const gap = plate(u*.71+4.7,v*.19+7.1)
      const ridge = 1 - Math.exp(-gap * 8)
      const fissure = Math.exp(-plate(u*2.7,v*.53)*13)
      const relief = .35*ridge - .079*fissure + .076*noise(u*4,z*.86) + .05*grain
      // A broad curved trunk with shallow undulations under the broken surface.
      elevations[index] = relief - .006*x*x + .16*noise(x*.37,z*.28)
      exposure[index] = clamp(.93*ridge - .24*fissure + .22*(grain-.5))
    }
  }
  function ground(x,z) {
    const u = (x+extent)/grid, v = (z+extent)/grid
    const i = Math.floor(u), j = Math.floor(v)
    const a = u-i, b = v-j, k = j*stride+i
    if (a+b <= 1) return elevations[k]*(1-a-b) + elevations[k+1]*a + elevations[k+stride]*b
    return elevations[k+stride+1]*(a+b-1) + elevations[k+stride]*(1-a) + elevations[k+1]*(1-b)
  }
  // Seamless fine grain for close views, generated locally for offline play.
  function createGrain(T) {
    const size = 1024
    const data = new Uint8Array(size*size*4)
    function tile(u,v,width,height) {
      const x = u*width, y = v*height
      const i = Math.floor(x), j = Math.floor(y)
      const a = smooth(x-i), b = smooth(y-j)
      const left = i%width, right = (i+1)%width
      const top = j%height, bottom = (j+1)%height
      return (1-b)*((1-a)*hash(left,top)+a*hash(right,top))
           + b*((1-a)*hash(left,bottom)+a*hash(right,bottom))
    }
    for(let j=0; j<size; j++) {
      for(let i=0; i<size; i++) {
        const u = i/size, v = j/size
        const fiber = u + .027*tile(u,v,9,7) + .006*tile(u,v,46,25)
        const flake = tile(fiber,v,30,6)
        const split = Math.abs(tile(fiber,v,42,9)-.5)
        const streak = tile(fiber,v,125,22)
        const speckle = tile(fiber,v,340,166)
        const cuts = Math.max(0,1-split*22) * smooth(flake)
        const splitFiber = Math.abs(tile(fiber,v,83,12)-.5)
        const sliver = Math.max(0,1-splitFiber*12) * smooth(1-flake)
        const value = clamp(.085 + .22*flake + .38*streak + .35*speckle
          + .34*hash(i,j) - .73*cuts - .68*sliver)
        const index = 4*(j*size+i)
        data[index] = data[index+1] = data[index+2] = Math.round(255*value)
        data[index+3] = 255
      }
    }
    const texture = new T.DataTexture(data,size,size)
    texture.generateMipmaps = true
    texture.magFilter = T.LinearFilter
    texture.minFilter = T.LinearMipmapLinearFilter
    texture.needsUpdate = true
    return texture
  }
  function createMesh(T) {
    const geometry = new T.PlaneGeometry(2*extent,2*extent,segments,segments).rotateX(-Math.PI/2)
    const colors = new Float32Array(elevations.length*3)
    const dark = new T.Color(0x160e0b), timber = new T.Color(0x906549)
    const ash = new T.Color(0xb5a18a), lichen = new T.Color(0x85874b)
    const color = new T.Color()
    const position = geometry.attributes.position
    for(let i=0; i<elevations.length; i++) {
      const x = position.getX(i), z = position.getZ(i)
      position.setY(i,elevations[i])
      const weather = noise(x*2.8,z*1.1)
      const moss = clamp((noise(x*1.1+51,z*.76)+.38*noise(x*13,z*10)-1.01)*6)
      color.copy(timber).lerp(ash,weather*.79).lerp(lichen,moss)
      color.lerp(dark,1-exposure[i]**1.6).toArray(colors,3*i)
    }
    geometry.setAttribute('color',new T.BufferAttribute(colors,3))
    geometry.computeVertexNormals()
    const grain = createGrain(T)
    grain.wrapS = grain.wrapT = T.RepeatWrapping
    grain.repeat.set(8,8)
    grain.anisotropy = 4
    const material = new T.MeshStandardMaterial({
      vertexColors:true, map:grain, bumpMap:grain, bumpScale:.26, roughness:.96
    })
    const trunk = new T.Mesh(geometry,material)
    trunk.castShadow = trunk.receiveShadow = true
    return trunk
  }
  return {ground,createMesh}
})()
if (typeof module !== 'undefined') module.exports = Bark
