  // ====================================================================================
  // DETERMINISTISCHE MATHE (29.12.) -- ERZEUGT von scripts/erzeuge-arena-engine-mathe.mjs, nicht von Hand aendern.
  // Browser-Versionen runden atan2, exp, log, sin, pow ... im letzten Bit verschieden; ein TDM-Gefecht ging dadurch beim
  // Zuschauen anders aus als gebucht. Die Engine rechnet deshalb ueberall mit denselben Fassungen (`const Math` im IIFE-Kopf).
  // sin/cos/pow: glibc (LGPL 2.1, IBM/FSF/ARM), Rest: fdlibm (Sun Microsystems). Quellen und Lizenz: lib/battle/.
  // ====================================================================================
  function olyMatheErzeugen(G){
    const chr=(()=>{
const SINCOSTAB_WORTE = [
  0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x3ff00000, 0x00000000, 0x00000000, 0x00000000,
  0x3f7fffea, 0xaaaeeeef, 0xbc1e45e2, 0xec67b77c, 0x3fefffc0, 0x00155552, 0x3c8f4a01, 0xa0196dae,
  0x3f8fffaa, 0xaaeeeed5, 0xbc02ab63, 0x9a9f0777, 0x3fefff00, 0x0155549f, 0x3c828a28, 0xa03a5ef3,
  0x3f97ff70, 0x01033255, 0x3bfefe2b, 0x51527336, 0x3feffdc0, 0x06bff7e6, 0x3c8ae6da, 0xe86977bd,
  0x3f9ffeaa, 0xaeeee86f, 0xbc3cd406, 0xfb224ae2, 0x3feffc00, 0x155527d3, 0xbc83b544, 0x92d89b5b,
  0x3fa3feb2, 0xb12d45d5, 0x3c34ec54, 0x203d1c11, 0x3feff9c0, 0x3414a7ba, 0x3c6991f4, 0xbe6c59bf,
  0x3fa7fdc0, 0x1032fba9, 0xbc4599bd, 0xf46e997a, 0x3feff700, 0x6bfdf99f, 0xbc78b3b5, 0x60648d5f,
  0x3fabfc6d, 0x78586dac, 0x3c18e4fd, 0x03dbf236, 0x3feff3c0, 0xc8103a31, 0x3c74856d, 0xbddc0e66,
  0x3faffaaa, 0xeeed4edb, 0xbc42d16d, 0x32684b69, 0x3feff001, 0x5549f4d3, 0x3c832838, 0x7b99426f,
  0x3fb1fc34, 0x3d808bef, 0xbc5f3d32, 0xe6f3be4f, 0x3fefebc2, 0x22a8ef9f, 0x3c579349, 0x34f54c77,
  0x3fb3facb, 0x12d1755b, 0xbc592191, 0x5299468c, 0x3fefe703, 0x4129ef6f, 0xbc6cbf43, 0x37c96f97,
  0x3fb5f911, 0xfd10b737, 0xbc50184f, 0x02be9102, 0x3fefe1c4, 0xc3c873eb, 0xbc35a9c9, 0x057c4a02,
  0x3fb7f701, 0x032550e4, 0x3c3afc2d, 0x1800501a, 0x3fefdc06, 0xbf7e6b9b, 0x3c831902, 0xb535f8db,
  0x3fb9f490, 0x2d55d1f9, 0x3c52696d, 0x7eac1dc1, 0x3fefd5c9, 0x4b43e000, 0xbc62e768, 0xcb4f92f9,
  0x3fbbf1b7, 0x8568391d, 0x3c5e9184, 0x1dea4cc8, 0x3fefcf0c, 0x800e99b1, 0x3c6ea3d7, 0x86d186ac,
  0x3fbdee6f, 0x16c1cce6, 0xbc450f8e, 0x2fb71673, 0x3fefc7d0, 0x78d1bc88, 0x3c8075d2, 0x447db685,
  0x3fbfeaae, 0xee86ee36, 0xbc4afcb2, 0xbcc6f03b, 0x3fefc015, 0x527d5bd3, 0x3c8b68f3, 0x5094efb8,
  0x3fc0f337, 0x8ddd71d1, 0x3c6d8468, 0x724f0f9e, 0x3fefb7db, 0x2bfe0695, 0x3c821dad, 0xf4f65ab1,
  0x3fc1f0d3, 0xd7afceaf, 0xbc66ef95, 0x099769a5, 0x3fefaf22, 0x263c4bd3, 0xbc552ace, 0x133a2769,
  0x3fc2ee28, 0x5e4ab88f, 0xbc6e4d0f, 0x05dee058, 0x3fefa5ea, 0x641c36f2, 0x3c404da6, 0xed17cc7c,
  0x3fc3eb31, 0x2c5d66cb, 0x3c647d66, 0x6b66cb91, 0x3fef9c34, 0x0a7cc428, 0x3c8c5b6b, 0x063b7462,
  0x3fc4e7ea, 0x4dc5f27b, 0x3c5949db, 0x2ac072fc, 0x3fef91ff, 0x40374d01, 0xbc67d03f, 0x4d3a9e4c,
  0x3fc5e44f, 0xcfa126f3, 0xbc66f443, 0x063f89b6, 0x3fef874c, 0x2e1eecf6, 0xbc8c6514, 0xe1332b16,
  0x3fc6e05d, 0xc05a4d4c, 0xbbd32c5c, 0x8b81c940, 0x3fef7c1a, 0xfeffde24, 0xbc78f55b, 0xc47540b1,
  0x3fc7dc10, 0x2fbaf2b5, 0x3c45ab50, 0xe23c97c3, 0x3fef706b, 0xdf9ece1c, 0xbc8698c8, 0x0c36dcb4,
  0x3fc8d763, 0x2efaa944, 0xbc620fa2, 0x62cbb953, 0x3fef643e, 0xfeb82acd, 0x3c76b00a, 0xc1fe28ac,
  0x3fc9d252, 0xd0cec312, 0x3c59c43d, 0x80b1137d, 0x3fef5794, 0x8cff6797, 0x3c6e3a0d, 0x3e03b1d5,
  0x3fcaccdb, 0x297a0765, 0xbc59883b, 0x57d6cdeb, 0x3fef4a6c, 0xbd1e3a79, 0x3c813df0, 0xedaebb57,
  0x3fcbc6f8, 0x4edc6199, 0x3c69c1a5, 0x6a7b0cab, 0x3fef3cc7, 0xc3b3d16e, 0xbc621a3a, 0xd28a3494,
  0x3fccc0a6, 0x588289a3, 0xbc6868d0, 0x9bc87c6b, 0x3fef2ea5, 0xd753ffed, 0x3c8cc421, 0x5f56d583,
  0x3fcdb9e1, 0x5fb5a5d0, 0xbc632e20, 0xd6cc6fc2, 0x3fef2007, 0x3086649f, 0x3c7b9404, 0x16c1984b,
  0x3fceb2a5, 0x7f8ae5a3, 0xbc60be06, 0xaf572ceb, 0x3fef10ec, 0x09c5873b, 0x3c8d9072, 0x762c1283,
  0x3fcfaaee, 0xd4f31577, 0xbc615d88, 0x508e32b8, 0x3fef0154, 0x9f7deea1, 0x3c8d3c1e, 0x99e5cafd,
  0x3fd0515c, 0xbf65155c, 0xbc79b8c2, 0x9dfd8ec8, 0x3feef141, 0x300d2f26, 0xbc82aa1b, 0x08ded372,
  0x3fd0cd00, 0xcef36436, 0xbc79fb0a, 0x0c93e2b5, 0x3feee0b1, 0xfbc0f11c, 0xbc4bfd23, 0x80bbc3b1,
  0x3fd14861, 0xaa94ddeb, 0xbc6be881, 0xb5b615a4, 0x3feecfa7, 0x44d5efa1, 0xbc556d0a, 0x4af541d0,
  0x3fd1c37d, 0x64c6b876, 0x3c746076, 0xfe0dcff5, 0x3feebe21, 0x4f76efa8, 0xbc802f9f, 0x12ba543e,
  0x3fd23e52, 0x111aaf36, 0xbc74f080, 0x334eff18, 0x3feeac20, 0x61bbaf4f, 0x3c62c1d5, 0x3e94658d,
  0x3fd2b8dd, 0xc43eb49f, 0x3c615538, 0x99f2d807, 0x3fee99a4, 0xc3a7cd83, 0xbc82264b, 0x1bc53ce8,
  0x3fd3331e, 0x94049f87, 0x3c7e0cb6, 0xb40c302c, 0x3fee86ae, 0xbf29a9ed, 0x3c89397a, 0xfdbb58a7,
  0x3fd3ad12, 0x9769d3d8, 0x3c003d55, 0x04878398, 0x3fee733e, 0xa0193d40, 0xbc86428b, 0x3546ce13,
  0x3fd426b7, 0xe69ee697, 0xbc7f09c7, 0x5705c59f, 0x3fee5f54, 0xb436e9d0, 0x3c87eb0f, 0xd02fc8bc,
  0x3fd4a00c, 0x9b0f3d20, 0x3c7823ba, 0x6bb08ead, 0x3fee4af1, 0x4b2a449c, 0xbc868ca0, 0x2e8a6833,
  0x3fd5190e, 0xcf68a77a, 0x3c7b3571, 0x55eef0f3, 0x3fee3614, 0xb680d6a5, 0xbc727793, 0xaa015237,
  0x3fd591bc, 0x9fa2f597, 0x3c67c74b, 0xac3fe0cb, 0x3fee20bf, 0x49acd6c1, 0xbc5660ae, 0xc7ef636c,
  0x3fd60a14, 0x29078775, 0x3c5b1fd8, 0x0ba89133, 0x3fee0af1, 0x5a03dbce, 0x3c5fe8e7, 0x02771ae6,
  0x3fd68213, 0x8a38d7f7, 0xbc7d8892, 0x02444aad, 0x3fedf4ab, 0x3ebd875e, 0xbc8e2d8a, 0x7e6736c4,
  0x3fd6f9b8, 0xe33a0255, 0x3c742bc1, 0x4ee9da0d, 0x3feddded, 0x50f228d6, 0xbc6e80c8, 0xd42ba2bf,
  0x3fd77102, 0x55764214, 0xbc66ead7, 0x314bb6ce, 0x3fedc6b7, 0xeb995912, 0x3c54b364, 0x776dcd35,
  0x3fd7e7ee, 0x03c86d4e, 0xbc7b63bc, 0xdabf5af2, 0x3fedaf0b, 0x6b888e83, 0x3c8a249e, 0x2b5e5cea,
  0x3fd85e7a, 0x12826949, 0x3c78a40e, 0x9b5face0, 0x3fed96e8, 0x2f71a9dc, 0x3c8ff61b, 0xd5d2039d,
  0x3fd8d4a4, 0xa774992f, 0x3c744a02, 0xea766326, 0x3fed7e4e, 0x97e17b4a, 0xbc63b770, 0x352bed94,
  0x3fd94a6b, 0xe9f546c5, 0xbc769ce1, 0x3e683f58, 0x3fed653f, 0x073e4040, 0xbc876236, 0x434bec37,
  0x3fd9bfce, 0x02e80510, 0x3c709e39, 0xa320b0a4, 0x3fed4bb9, 0xe1c619e0, 0x3c8f34bb, 0x77858f61,
  0x3fda34c9, 0x1cc50cca, 0xbc5a310e, 0x3b50cecd, 0x3fed31bf, 0x8d8d7c06, 0x3c7e60dd, 0x3089cbdd,
  0x3fdaa95b, 0x63a09277, 0xbc66293e, 0xb13c0381, 0x3fed1750, 0x727d94f0, 0x3c80d52b, 0x1ec1a48e,
  0x3fdb1d83, 0x05321617, 0xbc7ae242, 0xcb99f519, 0x3fecfc6c, 0xfa52ad9f, 0x3c88b5b5, 0x508f2a0d,
  0x3fdb913e, 0x30dbac43, 0xbc7e38ad, 0x2f6c3ff1, 0x3fece115, 0x909a82e5, 0x3c81f139, 0xbb31109a,
  0x3fdc048b, 0x17b140a3, 0x3c619fe6, 0x757e9fa7, 0x3fecc54a, 0xa2b2972e, 0x3c64ee16, 0x2ba83a98,
  0x3fdc7767, 0xec7fd19e, 0xbc5eb14d, 0x1a3d5826, 0x3feca90c, 0x9fc67d0b, 0xbc646a81, 0x485e3462,
  0x3fdce9d2, 0xe3d4a51f, 0xbc62fc8a, 0x12dae298, 0x3fec8c5b, 0xf8ce1a84, 0x3c7ab3d1, 0xa1590123,
  0x3fdd5bca, 0x34047661, 0x3c728a44, 0xa75fc29c, 0x3fec6f39, 0x208be53b, 0xbc8741db, 0xfbaadb42,
  0x3fddcd4c, 0x15329c9a, 0x3c70d4c6, 0xe171fd9a, 0x3fec51a4, 0x8b8b175e, 0xbc61bbb4, 0x3b9aa880,
  0x3fde3e56, 0xc1582a69, 0xbc50a482, 0x1099f88f, 0x3fec339e, 0xb01ddd81, 0xbc8caaf5, 0xee82c5c0,
  0x3fdeaee8, 0x744b05f0, 0xbc5789b4, 0x3c9b027d, 0x3fec1528, 0x065b7d50, 0xbc889211, 0x1312e828,
  0x3fdf1eff, 0x6bc4f97b, 0x3c717212, 0xf8a7525c, 0x3febf641, 0x081e7536, 0x3c8b7bd7, 0x1628a9a1,
  0x3fdf8e99, 0xe76abc97, 0x3c59d950, 0xaf2d00a3, 0x3febd6ea, 0x310294f5, 0x3c731bbc, 0xc88c109d,
  0x3fdffdb6, 0x28d2f57a, 0x3c6f4a99, 0x2e905b6a, 0x3febb723, 0xfe630f32, 0x3c772bd2, 0x452d0a39,
  0x3fe03629, 0x39c69955, 0xbc82d8cd, 0x78397b01, 0x3feb96ee, 0xef58840e, 0x3c545a3c, 0xc78fade0,
  0x3fe06d36, 0x86946e5b, 0x3c83f5ae, 0x4538ff1b, 0x3feb764b, 0x84b704c2, 0xbc8f5848, 0xc21b389b,
  0x3fe0a402, 0x1e9e1001, 0xbc86f643, 0xa13914f6, 0x3feb553a, 0x410c104e, 0x3c58ff79, 0x47027a16,
  0x3fe0da8b, 0x26b5672e, 0xbc8a58de, 0xf0bee909, 0x3feb33bb, 0xa89c8948, 0x3c8ea6a5, 0x1d1f6ca9,
  0x3fe110d0, 0xc4b69c3b, 0x3c8d9189, 0x98809981, 0x3feb11d0, 0x4162a4c6, 0x3c71dd56, 0x1efbc0c2,
  0x3fe146d2, 0x1f8b7f82, 0x3c7bf953, 0x5e2739a8, 0x3feaef78, 0x930bd275, 0xbc7f8362, 0x79746f94,
  0x3fe17c8e, 0x5f2eedb0, 0x3c635e57, 0x102e2488, 0x3feaccb5, 0x26f69de5, 0x3c88fb6a, 0x8dd6b6cc,
  0x3fe1b204, 0xacb02fdd, 0xbc5f190c, 0x70cbb5ff, 0x3feaa986, 0x88308913, 0xbc0b83d6, 0x07cd5070,
  0x3fe1e734, 0x3236574c, 0x3c722a3f, 0xa4f41d5a, 0x3fea85ed, 0x4373e02d, 0x3c69be06, 0x385ec792,
  0x3fe21c1c, 0x1b0394cf, 0x3c5e5b32, 0x4b23aa31, 0x3fea61e9, 0xe72586af, 0x3c858330, 0xe2fd453f,
  0x3fe250bb, 0x93788bbb, 0x3c7ea3d0, 0x2457bcce, 0x3fea3d7d, 0x0352bdcf, 0xbc868dba, 0xeca19669,
  0x3fe28511, 0xc917a067, 0xbc801df1, 0xd9a16b70, 0x3fea18a7, 0x29aee445, 0x3c395e25, 0x736c0358,
  0x3fe2b91d, 0xea88421e, 0xbc8fa371, 0xdb216ab0, 0x3fe9f368, 0xed912f85, 0xbc81d200, 0xc5791606,
  0x3fe2ecdf, 0x279a3082, 0x3c8d3557, 0xe0e7e37e, 0x3fe9cdc2, 0xe3f25e5c, 0x3c83f991, 0x12993f62,
  0x3fe32054, 0xb148bc4f, 0x3c8f6b42, 0x095a135b, 0x3fe9a7b5, 0xa36a6514, 0x3c8722cf, 0xcc9fa7a9,
  0x3fe3537d, 0xb9be0367, 0x3c6b327e, 0x7af040f0, 0x3fe98141, 0xc42e1310, 0x3c8d1ff8, 0x0488f08d,
  0x3fe38659, 0x7456282b, 0xbc710fad, 0xa93b07a8, 0x3fe95a67, 0xe00cb1fd, 0xbc80befd, 0xa21f862d,
  0x3fe3b8e7, 0x15a2840a, 0xbc797653, 0xa7d2f07b, 0x3fe93328, 0x926d9e92, 0xbc8bb770, 0x03600cda,
  0x3fe3eb25, 0xd36cd53a, 0xbc5be570, 0xe1570fc0, 0x3fe90b84, 0x784ddaf7, 0xbc70feb1, 0x0ab93b87,
  0x3fe41d14, 0xe4ba6790, 0x3c84608f, 0xd287ecf5, 0x3fe8e37c, 0x303d9ad1, 0xbc6463a4, 0xb53d4bf8,
  0x3fe44eb3, 0x81cf386b, 0xbc83ed6c, 0x1e6a5505, 0x3fe8bb10, 0x5a5dc900, 0x3c8863e0, 0x3e9474c1,
  0x3fe48000, 0xe431159f, 0xbc8b194a, 0x7463ed10, 0x3fe89241, 0x985d871f, 0x3c8c48d9, 0xc413ed84,
  0x3fe4b0fc, 0x46aab761, 0x3c20da05, 0x738cc59a, 0x3fe86910, 0x8d77a6c6, 0x3c7338ff, 0xe2bfe9dd,
  0x3fe4e1a4, 0xe54ed51b, 0xbc8a492f, 0x89b7c76a, 0x3fe83f7d, 0xde701ca0, 0xbc4152cf, 0x609bc6e8,
  0x3fe511f9, 0xfd7b351c, 0xbc85c0e8, 0x61c48831, 0x3fe8158a, 0x31916d5d, 0xbc6de8b9, 0x0b8228de,
  0x3fe541fa, 0xcddbb724, 0x3c7232c2, 0x8520d391, 0x3fe7eb36, 0x2eaa1488, 0x3c5a1d65, 0xa4a5959f,
  0x3fe571a6, 0x966d59b3, 0x3c5c843b, 0x4d0fb198, 0x3fe7c082, 0x7f09e54f, 0xbc6c73d6, 0xd72aee68,
  0x3fe5a0fc, 0x98813a12, 0xbc8d82e2, 0xb7d4227b, 0x3fe7956f, 0xcd7f6543, 0xbc8ab276, 0xe9d45ae4,
  0x3fe5cffc, 0x16bf8f0d, 0x3c896cb3, 0x70eb578a, 0x3fe769fe, 0xc655211f, 0xbc6827d5, 0xcf8c68c5,
  0x3fe5fea4, 0x552a9e57, 0x3c80b6ce, 0xf7ee20b7, 0x3fe73e30, 0x174efba1, 0xbc65d3ae, 0x3d94ad5f,
  0x3fe62cf4, 0x9921ac79, 0xbc8edd98, 0x55b6241a, 0x3fe71204, 0x6fa77678, 0x3c8425b0, 0xa5029c81,
  0x3fe65aec, 0x2963e755, 0x3c8126f9, 0x6b71053c, 0x3fe6e57c, 0x800cf55e, 0x3c860286, 0xdedbd0a6,
  0x3fe6888a, 0x4e134b2f, 0xbc86b7d3, 0x7644d5e6, 0x3fe6b898, 0xfa9efb5d, 0x3c715ac7, 0x86ccf4b2,
  0x3fe6b5ce, 0x50b7821a, 0xbc65d515, 0x8f702e0f, 0x3fe68b5a, 0x92eb6253, 0xbc89a91a, 0xd985f89c,
  0x3fe6e2b7, 0x7c40bde1, 0xbc70e729, 0x857fad53, 0x3fe65dc1, 0xfdeb8cba, 0xbc597c1b, 0x47337c77,
  0x3fe70f45, 0x1d0a8c40, 0x3c697ede, 0x3885770d, 0x3fe62fcf, 0xf20191c7, 0x3c6d9143, 0x895756ef,
  0x3fe73b76, 0x80dea578, 0xbc722483, 0x06dc12a2, 0x3fe60185, 0x26f563df, 0x3c846ca5, 0xe0e432d0,
  0x3fe7674a, 0xf6f7b524, 0x3c7e9d3f, 0x94ac84a8, 0x3fe5d2e2, 0x55f1f17a, 0x3c803141, 0x04c8892b,
  0x3fe792c1, 0xd0041d52, 0xbc8abf05, 0xeeb354eb, 0x3fe5a3e8, 0x39824077, 0x3c8428aa, 0x2759be62,
  0x3fe7bdda, 0x5e28b3c2, 0x3c4ad119, 0x7ccd0393, 0x3fe57497, 0x8d8e83f2, 0x3c8f4714, 0xaf282d23,
  0x3fe7e893, 0xf5037959, 0x3c80eefb, 0xaa650c4c, 0x3fe544f1, 0x0f592ca5, 0xbc8e7ae8, 0xe6c7a62f,
  0x3fe812ed, 0xe9ae4ba4, 0xbc87830a, 0xdf402dda, 0x3fe514f5, 0x7d7bf3da, 0x3c747a10, 0x8073c259,
];
const POW_LN2HI =  0.6931471805598903;
const POW_LN2LO =  5.497923018708371e-14;
const POW_POLY = [-0.5, -0.6666666666666679, 0.5000000000000007, 0.7999999995323976, -0.6666666663487739, -1.142909628459501, 1.0000415263675542];
const POW_TAB_WORTE = [
  0x3ff6a000, 0x00000000, 0xbfd62c82, 0xf2b9c800, 0x3cfab424, 0x28375680,
  0x3ff68000, 0x00000000, 0xbfd5d1bd, 0xbf580800, 0xbd1ca508, 0xd8e0f720,
  0x3ff66000, 0x00000000, 0xbfd57677, 0x17455800, 0xbd2362a4, 0xd5b6506d,
  0x3ff64000, 0x00000000, 0xbfd51aad, 0x872df800, 0xbce684e4, 0x9eb067d5,
  0x3ff62000, 0x00000000, 0xbfd4be5f, 0x95777800, 0xbd041b69, 0x93293ee0,
  0x3ff60000, 0x00000000, 0xbfd4618b, 0xc21c6000, 0x3d13d82f, 0x484c84cc,
  0x3ff5e000, 0x00000000, 0xbfd40430, 0x8686a800, 0x3cdc42f3, 0xed820b3a,
  0x3ff5c000, 0x00000000, 0xbfd3a64c, 0x55694800, 0x3d20b1c6, 0x86519460,
  0x3ff5a000, 0x00000000, 0xbfd347dd, 0x9a988000, 0x3d25594d, 0xd4c58092,
  0x3ff58000, 0x00000000, 0xbfd2e8e2, 0xbae12000, 0x3d267b1e, 0x99b72bd8,
  0x3ff56000, 0x00000000, 0xbfd2895a, 0x13de8800, 0x3d15ca14, 0xb6cfb03f,
  0x3ff56000, 0x00000000, 0xbfd2895a, 0x13de8800, 0x3d15ca14, 0xb6cfb03f,
  0x3ff54000, 0x00000000, 0xbfd22941, 0xfbcf7800, 0xbd165a24, 0x2853da76,
  0x3ff52000, 0x00000000, 0xbfd1c898, 0xc1699800, 0xbd1fafbc, 0x68e75404,
  0x3ff50000, 0x00000000, 0xbfd1675c, 0xababa800, 0x3d1f1fc6, 0x3382a8f0,
  0x3ff4e000, 0x00000000, 0xbfd1058b, 0xf9ae4800, 0xbd26a8c4, 0xfd055a66,
  0x3ff4c000, 0x00000000, 0xbfd0a324, 0xe2739000, 0xbd0c6bee, 0x7ef4030e,
  0x3ff4a000, 0x00000000, 0xbfd04025, 0x94b4d000, 0xbcf036b8, 0x9ef42d7f,
  0x3ff4a000, 0x00000000, 0xbfd04025, 0x94b4d000, 0xbcf036b8, 0x9ef42d7f,
  0x3ff48000, 0x00000000, 0xbfcfb918, 0x6d5e4000, 0x3d0d572a, 0xab993c87,
  0x3ff46000, 0x00000000, 0xbfcef0ad, 0xcbdc6000, 0x3d2b26b7, 0x9c86af24,
  0x3ff44000, 0x00000000, 0xbfce2707, 0x6e2af000, 0xbd172f4f, 0x543fff10,
  0x3ff42000, 0x00000000, 0xbfcd5c21, 0x6b4fc000, 0x3d21ba91, 0xbbca681b,
  0x3ff40000, 0x00000000, 0xbfcc8ff7, 0xc79aa000, 0x3d27794f, 0x689f8434,
  0x3ff40000, 0x00000000, 0xbfcc8ff7, 0xc79aa000, 0x3d27794f, 0x689f8434,
  0x3ff3e000, 0x00000000, 0xbfcbc286, 0x742d9000, 0x3d194eb0, 0x318bb78f,
  0x3ff3c000, 0x00000000, 0xbfcaf3c9, 0x4e80c000, 0x3cba4e63, 0x3fcd9066,
  0x3ff3a000, 0x00000000, 0xbfca23bc, 0x1fe2b000, 0xbd258c64, 0xdc46c1ea,
  0x3ff3a000, 0x00000000, 0xbfca23bc, 0x1fe2b000, 0xbd258c64, 0xdc46c1ea,
  0x3ff38000, 0x00000000, 0xbfc9525a, 0x9cf45000, 0xbd2ad1d9, 0x04c1d4e3,
  0x3ff36000, 0x00000000, 0xbfc87fa0, 0x6520d000, 0x3d2bbdbf, 0x7fdbfa09,
  0x3ff34000, 0x00000000, 0xbfc7ab89, 0x0210e000, 0x3d2bdb90, 0x72534a58,
  0x3ff34000, 0x00000000, 0xbfc7ab89, 0x0210e000, 0x3d2bdb90, 0x72534a58,
  0x3ff32000, 0x00000000, 0xbfc6d60f, 0xe719d000, 0xbd10e46a, 0xa3b2e266,
  0x3ff30000, 0x00000000, 0xbfc5ff30, 0x70a79000, 0xbd1e9e43, 0x9f105039,
  0x3ff30000, 0x00000000, 0xbfc5ff30, 0x70a79000, 0xbd1e9e43, 0x9f105039,
  0x3ff2e000, 0x00000000, 0xbfc526e5, 0xe3a1b000, 0xbd20de8b, 0x90075b8f,
  0x3ff2c000, 0x00000000, 0xbfc44d2b, 0x6ccb8000, 0x3d170cc1, 0x6135783c,
  0x3ff2c000, 0x00000000, 0xbfc44d2b, 0x6ccb8000, 0x3d170cc1, 0x6135783c,
  0x3ff2a000, 0x00000000, 0xbfc371fc, 0x201e9000, 0x3cf17886, 0x4d27543a,
  0x3ff28000, 0x00000000, 0xbfc29552, 0xf81ff000, 0xbd248d30, 0x1771c408,
  0x3ff26000, 0x00000000, 0xbfc1b72a, 0xd52f6000, 0xbd2e80a4, 0x1811a396,
  0x3ff26000, 0x00000000, 0xbfc1b72a, 0xd52f6000, 0xbd2e80a4, 0x1811a396,
  0x3ff24000, 0x00000000, 0xbfc0d77e, 0x7cd09000, 0x3d0a6996, 0x88e85bf4,
  0x3ff24000, 0x00000000, 0xbfc0d77e, 0x7cd09000, 0x3d0a6996, 0x88e85bf4,
  0x3ff22000, 0x00000000, 0xbfbfec91, 0x31dbe000, 0xbd257554, 0x5ca333f2,
  0x3ff20000, 0x00000000, 0xbfbe2707, 0x6e2b0000, 0x3d2a342c, 0x2af0003c,
  0x3ff20000, 0x00000000, 0xbfbe2707, 0x6e2b0000, 0x3d2a342c, 0x2af0003c,
  0x3ff1e000, 0x00000000, 0xbfbc5e54, 0x8f5bc000, 0xbd1d0c57, 0x585fbe06,
  0x3ff1c000, 0x00000000, 0xbfba926d, 0x3a4ae000, 0x3d253935, 0xe85baac8,
  0x3ff1c000, 0x00000000, 0xbfba926d, 0x3a4ae000, 0x3d253935, 0xe85baac8,
  0x3ff1a000, 0x00000000, 0xbfb8c345, 0xd631a000, 0x3d137c29, 0x4d2f5668,
  0x3ff1a000, 0x00000000, 0xbfb8c345, 0xd631a000, 0x3d137c29, 0x4d2f5668,
  0x3ff18000, 0x00000000, 0xbfb6f0d2, 0x8ae56000, 0xbd269737, 0xc93373da,
  0x3ff16000, 0x00000000, 0xbfb51b07, 0x3f062000, 0x3d1f025b, 0x61c65e57,
  0x3ff16000, 0x00000000, 0xbfb51b07, 0x3f062000, 0x3d1f025b, 0x61c65e57,
  0x3ff14000, 0x00000000, 0xbfb341d7, 0x961be000, 0x3d2c5eda, 0xccf913df,
  0x3ff14000, 0x00000000, 0xbfb341d7, 0x961be000, 0x3d2c5eda, 0xccf913df,
  0x3ff12000, 0x00000000, 0xbfb16536, 0xeea38000, 0x3d147c5e, 0x768fa309,
  0x3ff10000, 0x00000000, 0xbfaf0a30, 0xc0118000, 0x3d2d599e, 0x83368e91,
  0x3ff10000, 0x00000000, 0xbfaf0a30, 0xc0118000, 0x3d2d599e, 0x83368e91,
  0x3ff0e000, 0x00000000, 0xbfab42dd, 0x71198000, 0x3d1c827a, 0xe5d6704c,
  0x3ff0e000, 0x00000000, 0xbfab42dd, 0x71198000, 0x3d1c827a, 0xe5d6704c,
  0x3ff0c000, 0x00000000, 0xbfa77458, 0xf632c000, 0xbd2cfc46, 0x34f2a1ee,
  0x3ff0c000, 0x00000000, 0xbfa77458, 0xf632c000, 0xbd2cfc46, 0x34f2a1ee,
  0x3ff0a000, 0x00000000, 0xbfa39e87, 0xb9fec000, 0x3cf502b7, 0xf526feaa,
  0x3ff0a000, 0x00000000, 0xbfa39e87, 0xb9fec000, 0x3cf502b7, 0xf526feaa,
  0x3ff08000, 0x00000000, 0xbf9f829b, 0x0e780000, 0xbd298026, 0x7c7e09e4,
  0x3ff08000, 0x00000000, 0xbf9f829b, 0x0e780000, 0xbd298026, 0x7c7e09e4,
  0x3ff06000, 0x00000000, 0xbf97b91b, 0x07d58000, 0xbd288d54, 0x93faa639,
  0x3ff04000, 0x00000000, 0xbf8fc0a8, 0xb0fc0000, 0xbcdf1e7c, 0xf6d3a69c,
  0x3ff04000, 0x00000000, 0xbf8fc0a8, 0xb0fc0000, 0xbcdf1e7c, 0xf6d3a69c,
  0x3ff02000, 0x00000000, 0xbf7fe02a, 0x6b100000, 0xbd19e23f, 0x0dda40e4,
  0x3ff02000, 0x00000000, 0xbf7fe02a, 0x6b100000, 0xbd19e23f, 0x0dda40e4,
  0x3ff00000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000,
  0x3ff00000, 0x00000000, 0x00000000, 0x00000000, 0x00000000, 0x00000000,
  0x3fefc000, 0x00000000, 0x3f801015, 0x75890000, 0xbd10c76b, 0x999d2be8,
  0x3fef8000, 0x00000000, 0x3f902056, 0x58938000, 0xbd23dc5b, 0x06e2f7d2,
  0x3fef4000, 0x00000000, 0x3f984925, 0x28c90000, 0xbd2aa0ba, 0x325a0c34,
  0x3fef0000, 0x00000000, 0x3fa0415d, 0x89e74000, 0x3d0111c0, 0x5cf1d753,
  0x3feec000, 0x00000000, 0x3fa466ae, 0xd42e0000, 0xbd2c1673, 0x75bdfd28,
  0x3fee8000, 0x00000000, 0x3fa894aa, 0x149fc000, 0xbd197995, 0xd05a267d,
  0x3fee4000, 0x00000000, 0x3faccb73, 0xcdddc000, 0xbd1a68f2, 0x47d82807,
  0x3fee2000, 0x00000000, 0x3faeea31, 0xc006c000, 0xbd0e113e, 0x4fc93b7b,
  0x3fede000, 0x00000000, 0x3fb1973b, 0xd1466000, 0xbd25325d, 0x560d9e9b,
  0x3feda000, 0x00000000, 0x3fb3bdf5, 0xa7d1e000, 0x3d2cc85e, 0xa5db4ed7,
  0x3fed6000, 0x00000000, 0x3fb5e95a, 0x4d97a000, 0xbd2c6906, 0x3c5d1d1e,
  0x3fed4000, 0x00000000, 0x3fb700d3, 0x0aeac000, 0x3cec1e8d, 0xa99ded32,
  0x3fed0000, 0x00000000, 0x3fb9335e, 0x5d594000, 0x3d23115c, 0x3abd47da,
  0x3fecc000, 0x00000000, 0x3fbb6ac8, 0x8dad6000, 0xbd139080, 0x2bf768e5,
  0x3feca000, 0x00000000, 0x3fbc8858, 0x01bc4000, 0x3d2646d1, 0xc65aacd3,
  0x3fec6000, 0x00000000, 0x3fbec739, 0x830a2000, 0xbd2dc068, 0xafe645e0,
  0x3fec4000, 0x00000000, 0x3fbfe891, 0x39dbe000, 0xbd2534d6, 0x4fa10afd,
  0x3fec0000, 0x00000000, 0x3fc1178e, 0x8227e000, 0x3d21ef78, 0xce2d07f2,
  0x3febe000, 0x00000000, 0x3fc1aa2b, 0x7e23f000, 0x3d2ca78e, 0x44389934,
  0x3feba000, 0x00000000, 0x3fc2d161, 0x0c868000, 0x3d039d6c, 0xcb81b4a1,
  0x3feb8000, 0x00000000, 0x3fc365fc, 0xb0159000, 0x3cc62fa8, 0x234b7289,
  0x3feb4000, 0x00000000, 0x3fc4913d, 0x8333b000, 0x3d258379, 0x54fdb678,
  0x3feb2000, 0x00000000, 0x3fc527e5, 0xe4a1b000, 0x3d2633e8, 0xe5697dc7,
  0x3feae000, 0x00000000, 0x3fc6574e, 0xbe8c1000, 0x3d19cf8b, 0x2c3c2e78,
  0x3feac000, 0x00000000, 0x3fc6f012, 0x8b757000, 0xbd25118d, 0xe59c21e1,
  0x3feaa000, 0x00000000, 0x3fc7898d, 0x85445000, 0xbd1c6610, 0x70914305,
  0x3fea6000, 0x00000000, 0x3fc8beaf, 0xeb390000, 0xbd073d54, 0xaae92cd1,
  0x3fea4000, 0x00000000, 0x3fc95a5a, 0xdcf70000, 0x3d07f228, 0x58a0ff6f,
  0x3fea0000, 0x00000000, 0x3fca93ed, 0x3c8ae000, 0xbd287243, 0x50562169,
  0x3fe9e000, 0x00000000, 0x3fcb31d8, 0x575bd000, 0xbd0c358d, 0x4eace1aa,
  0x3fe9c000, 0x00000000, 0x3fcbd087, 0x383be000, 0xbd2d4bc4, 0x595412b6,
  0x3fe9a000, 0x00000000, 0x3fcc6ffb, 0xc6f01000, 0xbcf1ec72, 0xc5962bd2,
  0x3fe96000, 0x00000000, 0x3fcdb13d, 0xb0d49000, 0xbd2aff2a, 0xf715b035,
  0x3fe94000, 0x00000000, 0x3fce530e, 0xffe71000, 0x3cc21227, 0x6041f430,
  0x3fe92000, 0x00000000, 0x3fcef5ad, 0xe4dd0000, 0xbcca2115, 0x65bb8e11,
  0x3fe90000, 0x00000000, 0x3fcf991c, 0x6cb3b000, 0x3d1bcbec, 0xca0cdf30,
  0x3fe8c000, 0x00000000, 0x3fd07138, 0x604d5800, 0x3cf89cdb, 0x16ed4e91,
  0x3fe8a000, 0x00000000, 0x3fd0c42d, 0x67616000, 0x3d27188b, 0x163ceae9,
  0x3fe88000, 0x00000000, 0x3fd1178e, 0x8227e800, 0xbd2c210e, 0x63a5f01c,
  0x3fe86000, 0x00000000, 0x3fd16b5c, 0xcbacf800, 0x3d2b9acd, 0xf7a51681,
  0x3fe84000, 0x00000000, 0x3fd1bf99, 0x635a6800, 0x3d2ca6ed, 0x5147bdb7,
  0x3fe82000, 0x00000000, 0x3fd21445, 0x6d0eb800, 0x3d0a87de, 0xba46baea,
  0x3fe7e000, 0x00000000, 0x3fd2bef0, 0x7cdc9000, 0x3d2a9cfa, 0x4a5004f4,
  0x3fe7c000, 0x00000000, 0x3fd314f1, 0xe1d36000, 0xbd28e27a, 0xd3213cb8,
  0x3fe7a000, 0x00000000, 0x3fd36b67, 0x76be1000, 0x3d116ecd, 0xb0f177c8,
  0x3fe78000, 0x00000000, 0x3fd3c252, 0x77333000, 0x3d183b54, 0xb606bd5c,
  0x3fe76000, 0x00000000, 0x3fd419b4, 0x23d5e800, 0x3d08e436, 0xec90e09d,
  0x3fe74000, 0x00000000, 0x3fd4718d, 0xc271c800, 0xbd2f27ce, 0x0967d675,
  0x3fe72000, 0x00000000, 0x3fd4c9e0, 0x9e173000, 0xbd2e2089, 0x1b0ad8a4,
  0x3fe70000, 0x00000000, 0x3fd522ae, 0x0738a000, 0x3d2ebe70, 0x8164c759,
  0x3fe6e000, 0x00000000, 0x3fd57bf7, 0x53c8d000, 0x3d1faded, 0xee5d40ef,
  0x3fe6c000, 0x00000000, 0x3fd5d5bd, 0xdf596000, 0xbd0a0b2a, 0x08a465dc,
];
const EXP_INVLN2N =  184.6649652337873;
const EXP_NEGLN2HIN =  -0.005415212348111709;
const EXP_NEGLN2LON =  -1.2864023111638346e-14;
const EXP_SHIFT =  6755399441055744;
const EXP_POLY = [0.49999999999996786, 0.16666666666665886, 0.0416666808410674, 0.008333335853059549];
const EXP_TAB_WORTE = [
  0x00000000, 0x00000000, 0x3ff00000, 0x00000000, 0x3c9b3b4f, 0x1a88bf6e, 0x3feff63d, 0xa9fb3335,
  0xbc716013, 0x9cd8dc5d, 0x3fefec9a, 0x3e778061, 0xbc905e7a, 0x108766d1, 0x3fefe315, 0xe86e7f85,
  0x3c8cd252, 0x3567f613, 0x3fefd9b0, 0xd3158574, 0xbc8bce80, 0x23f98efa, 0x3fefd06b, 0x29ddf6de,
  0x3c60f74e, 0x61e6c861, 0x3fefc745, 0x18759bc8, 0x3c90a3e4, 0x5b33d399, 0x3fefbe3e, 0xcac6f383,
  0x3c979aa6, 0x5d837b6d, 0x3fefb558, 0x6cf9890f, 0x3c8eb51a, 0x92fdeffc, 0x3fefac92, 0x2b7247f7,
  0x3c3ebe3d, 0x702f9cd1, 0x3fefa3ec, 0x32d3d1a2, 0xbc6a0334, 0x89906e0b, 0x3fef9b66, 0xaffed31b,
  0xbc955652, 0x2a2fbd0e, 0x3fef9301, 0xd0125b51, 0xbc5080ef, 0x8c4eea55, 0x3fef8abd, 0xc06c31cc,
  0xbc91c923, 0xb9d5f416, 0x3fef829a, 0xaea92de0, 0x3c80d3e3, 0xe95c55af, 0x3fef7a98, 0xc8a58e51,
  0xbc801b15, 0xeaa59348, 0x3fef72b8, 0x3c7d517b, 0xbc8f1ff0, 0x55de323d, 0x3fef6af9, 0x388c8dea,
  0x3c8b898c, 0x3f1353bf, 0x3fef635b, 0xeb6fcb75, 0xbc96d99c, 0x7611eb26, 0x3fef5be0, 0x84045cd4,
  0x3c9aecf7, 0x3e3a2f60, 0x3fef5487, 0x3168b9aa, 0xbc8fe782, 0xcb86389d, 0x3fef4d50, 0x22fcd91d,
  0x3c8a6f41, 0x44a6c38d, 0x3fef463b, 0x88628cd6, 0x3c807a05, 0xb0e4047d, 0x3fef3f49, 0x917ddc96,
  0x3c968efd, 0xe3a8a894, 0x3fef387a, 0x6e756238, 0x3c875e18, 0xf274487d, 0x3fef31ce, 0x4fb2a63f,
  0x3c80472b, 0x981fe7f2, 0x3fef2b45, 0x65e27cdd, 0xbc96b87b, 0x3f71085e, 0x3fef24df, 0xe1f56381,
  0x3c82f7e1, 0x6d09ab31, 0x3fef1e9d, 0xf51fdee1, 0xbc3d219b, 0x1a6fbffa, 0x3fef187f, 0xd0dad990,
  0x3c8b3782, 0x720c0ab4, 0x3fef1285, 0xa6e4030b, 0x3c6e1492, 0x89cecb8f, 0x3fef0caf, 0xa93e2f56,
  0x3c834d75, 0x4db0abb6, 0x3fef06fe, 0x0a31b715, 0x3c864201, 0xe2ac744c, 0x3fef0170, 0xfc4cd831,
  0x3c8fdd39, 0x5dd3f84a, 0x3feefc08, 0xb26416ff, 0xbc86a380, 0x3b8e5b04, 0x3feef6c5, 0x5f929ff1,
  0xbc924aed, 0xcc4b5068, 0x3feef1a7, 0x373aa9cb, 0xbc9907f8, 0x1b512d8e, 0x3feeecae, 0x6d05d866,
  0xbc71d1e8, 0x3e9436d2, 0x3feee7db, 0x34e59ff7, 0xbc991919, 0xb3ce1b15, 0x3feee32d, 0xc313a8e5,
  0x3c859f48, 0xa72a4c6d, 0x3feedea6, 0x4c123422, 0xbc931260, 0x7a28698a, 0x3feeda45, 0x04ac801c,
  0xbc58a78f, 0x4817895b, 0x3feed60a, 0x21f72e2a, 0xbc7c2c9b, 0x67499a1b, 0x3feed1f5, 0xd950a897,
  0x3c4363ed, 0x60c2ac11, 0x3feece08, 0x6061892d, 0x3c966609, 0x3b0664ef, 0x3feeca41, 0xed1d0057,
  0x3c6ecce1, 0xdaa10379, 0x3feec6a2, 0xb5c13cd0, 0x3c93ff8e, 0x3f0f1230, 0x3feec32a, 0xf0d7d3de,
  0x3c7690ce, 0xbb7aafb0, 0x3feebfda, 0xd5362a27, 0x3c931dbd, 0xeb54e077, 0x3feebcb2, 0x99fddd0d,
  0xbc8f9434, 0x0071a38e, 0x3feeb9b2, 0x769d2ca7, 0xbc87decc, 0xdc93a349, 0x3feeb6da, 0xa2cf6642,
  0xbc78dec6, 0xbd0f385f, 0x3feeb42b, 0x569d4f82, 0xbc861246, 0xec7b5cf6, 0x3feeb1a4, 0xca5d920f,
  0x3c933505, 0x18fdd78e, 0x3feeaf47, 0x36b527da, 0x3c7b98b7, 0x2f8a9b05, 0x3feead12, 0xd497c7fd,
  0x3c9063e1, 0xe21c5409, 0x3feeab07, 0xdd485429, 0x3c34c785, 0x5019c6ea, 0x3feea926, 0x8a5946b7,
  0x3c9432e6, 0x2b64c035, 0x3feea76f, 0x15ad2148, 0xbc8ce44a, 0x6199769f, 0x3feea5e1, 0xb976dc09,
  0xbc8c33c5, 0x3bef4da8, 0x3feea47e, 0xb03a5585, 0xbc845378, 0x892be9ae, 0x3feea346, 0x34ccc320,
  0xbc93cedd, 0x78565858, 0x3feea238, 0x82552225, 0x3c5710aa, 0x807e1964, 0x3feea155, 0xd44ca973,
  0xbc93b3ef, 0xbf5e2228, 0x3feea09e, 0x667f3bcd, 0xbc6a12ad, 0x8734b982, 0x3feea012, 0x750bdabf,
  0xbc6367ef, 0xb86da9ee, 0x3fee9fb2, 0x3c651a2f, 0xbc80dc3d, 0x54e08851, 0x3fee9f7d, 0xf9519484,
  0xbc781f64, 0x7e5a3ecf, 0x3fee9f75, 0xe8ec5f74, 0xbc86ee4a, 0xc08b7db0, 0x3fee9f9a, 0x48a58174,
  0xbc861932, 0x1e55e68a, 0x3fee9feb, 0x564267c9, 0x3c909ccb, 0x5e09d4d3, 0x3feea069, 0x4fde5d3f,
  0xbc7b32dc, 0xb94da51d, 0x3feea114, 0x73eb0187, 0x3c94ecfd, 0x5467c06b, 0x3feea1ed, 0x0130c132,
  0x3c65ebe1, 0xabd66c55, 0x3feea2f3, 0x36cf4e62, 0xbc88a1c5, 0x2fb3cf42, 0x3feea427, 0x543e1a12,
  0xbc9369b6, 0xf13b3734, 0x3feea589, 0x994cce13, 0xbc805e84, 0x3a19ff1e, 0x3feea71a, 0x4623c7ad,
  0xbc94d450, 0xd872576e, 0x3feea8d9, 0x9b4492ed, 0x3c90ad67, 0x5b0e8a00, 0x3feeaac7, 0xd98a6699,
  0x3c8db72f, 0xc1f0eab4, 0x3feeace5, 0x422aa0db, 0xbc65b660, 0x9cc5e7ff, 0x3feeaf32, 0x16b5448c,
  0x3c7bf683, 0x59f35f44, 0x3feeb1ae, 0x99157736, 0xbc93091f, 0xa71e3d83, 0x3feeb45b, 0x0b91ffc6,
  0xbc5da9b8, 0x8b6c1e29, 0x3feeb737, 0xb0cdc5e5, 0xbc6c23f9, 0x7c90b959, 0x3feeba44, 0xcbc8520f,
  0xbc924343, 0x22f4f9aa, 0x3feebd82, 0x9fde4e50, 0xbc85ca6c, 0xd7668e4b, 0x3feec0f1, 0x70ca07ba,
  0x3c71affc, 0x2b91ce27, 0x3feec491, 0x82a3f090, 0x3c6dd235, 0xe10a73bb, 0x3feec863, 0x19e32323,
  0xbc87c504, 0x22622263, 0x3feecc66, 0x7b5de565, 0x3c8b1c86, 0xe3e231d5, 0x3feed09b, 0xec4a2d33,
  0xbc91bbd1, 0xd3bcbb15, 0x3feed503, 0xb23e255d, 0x3c90cc31, 0x9cee31d2, 0x3feed99e, 0x1330b358,
  0x3c846984, 0x6e735ab3, 0x3feede6b, 0x5579fdbf, 0xbc82dfcd, 0x978e9db4, 0x3feee36b, 0xbfd3f37a,
  0x3c8c1a77, 0x92cb3387, 0x3feee89f, 0x995ad3ad, 0xbc907b8f, 0x4ad1d9fa, 0x3feeee07, 0x298db666,
  0xbc55c3d9, 0x56dcaeba, 0x3feef3a2, 0xb84f15fb, 0xbc90a40e, 0x3da6f640, 0x3feef972, 0x8de5593a,
  0xbc68d6f4, 0x38ad9334, 0x3feeff76, 0xf2fb5e47, 0xbc91eee2, 0x6b588a35, 0x3fef05b0, 0x30a1064a,
  0x3c74ffd7, 0x0a5fddcd, 0x3fef0c1e, 0x904bc1d2, 0xbc91bdfb, 0xfa9298ac, 0x3fef12c2, 0x5bd71e09,
  0x3c736eae, 0x30af0cb3, 0x3fef199b, 0xdd85529c, 0x3c8ee332, 0x5c9ffd94, 0x3fef20ab, 0x5fffd07a,
  0x3c84e08f, 0xd10959ac, 0x3fef27f1, 0x2e57d14b, 0x3c63cdaf, 0x384e1a67, 0x3fef2f6d, 0x9406e7b5,
  0x3c676b2c, 0x6c921968, 0x3fef3720, 0xdcef9069, 0xbc808a18, 0x83ccb5d2, 0x3fef3f0b, 0x555dc3fa,
  0xbc8fad5d, 0x3ffffa6f, 0x3fef472d, 0x4a07897c, 0xbc900dae, 0x3875a949, 0x3fef4f87, 0x080d89f2,
  0x3c74a385, 0xa63d07a7, 0x3fef5818, 0xdcfba487, 0xbc82919e, 0x2040220f, 0x3fef60e3, 0x16c98398,
  0x3c8e5a50, 0xd5c192ac, 0x3fef69e6, 0x03db3285, 0x3c843a59, 0xac016b4b, 0x3fef7321, 0xf301b460,
  0xbc82d521, 0x07b43e1f, 0x3fef7c97, 0x337b9b5f, 0xbc892ab9, 0x3b470dc9, 0x3fef8646, 0x14f5a129,
  0x3c74b604, 0x603a88d3, 0x3fef902e, 0xe78b3ff6, 0x3c83c5ec, 0x519d7271, 0x3fef9a51, 0xfbc74c83,
  0xbc8ff712, 0x8fd391f0, 0x3fefa4af, 0xa2a490da, 0xbc8dae98, 0xe223747d, 0x3fefaf48, 0x2d8e67f1,
  0x3c8ec3bc, 0x41aa2008, 0x3fefba1b, 0xee615a27, 0x3c842b94, 0xc3a9eb32, 0x3fefc52b, 0x376bba97,
  0x3c8a64a9, 0x31d185ee, 0x3fefd076, 0x5b6e4540, 0xbc8e37ba, 0xe43be3ed, 0x3fefdbfd, 0xad9cbe14,
  0x3c77893b, 0x4d91cd9d, 0x3fefe7c1, 0x819e90d8, 0x3c5305c1, 0x4160cc89, 0x3feff3c2, 0x2b8f71f1,
];
const BI_32 = BigInt("32");
const BI_X3FE6955500000000 = BigInt("0x3fe6955500000000");
const BI_XFFFFFFFF00000000 = BigInt("0xffffffff00000000");
const BI_XFFFFFFFFF8000000 = BigInt("0xfffffffff8000000");
const BI_X3FF0000000000000 = BigInt("0x3ff0000000000000");
const BI_X7FF0000000000000 = BigInt("0x7ff0000000000000");
const BI_52 = BigInt("52");
const BI_45 = BigInt("45");
const BI_128 = BigInt("128");
const BI_XFFF = BigInt("0xfff");
const BI_1 = BigInt("1");
const BI_31 = BigInt("31");
const BI_X80000000 = BigInt("0x80000000");
const BI_0 = BigInt("0");
const BI_1009 = BigInt("1009");
const BI_1022 = BigInt("1022");
const BI_X8000000000000000 = BigInt("0x8000000000000000");
const BI_63 = BigInt("63");
const BI_X7FF = BigInt("0x7ff");
const BI_2 = BigInt("2");
const BI_X7FFFFFFFFFFFFFFF = BigInt("0x7fffffffffffffff");
const puffer = new ArrayBuffer(8);
const f64 = new Float64Array(puffer);
const u32 = new Uint32Array(puffer);
const u64 = new BigUint64Array(puffer);
f64[0] = 1;
const HOCH = u32[1] === 0x3ff00000 ? 1 : 0;
const NIEDRIG = 1 - HOCH;
function ausWorten(hoch, niedrig) {
  u32[HOCH] = hoch;
  u32[NIEDRIG] = niedrig;
  return f64[0];
}
function hochwort(x) {
  f64[0] = x;
  return u32[HOCH] | 0;
}
function niedrigwort(x) {
  f64[0] = x;
  return u32[NIEDRIG] | 0;
}
function asuint64(x) {
  f64[0] = x;
  return u64[0];
}
function asdouble(i) {
  u64[0] = BigInt.asUintN(64, i);
  return f64[0];
}
function copysign(betrag, vorzeichen) {
  const negativ = vorzeichen < 0 || Object.is(vorzeichen, -0);
  return negativ ? -Math.abs(betrag) : Math.abs(betrag);
}
function doublesAusWorten(worte) {
  const out = new Float64Array(worte.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = ausWorten(worte[2 * i], worte[2 * i + 1]);
  return out;
}
const SINCOSTAB = doublesAusWorten(SINCOSTAB_WORTE);
const S1 = ausWorten(0xbfc55555, 0x55555555); // -0x1.5555555555555p-3
const S2 = ausWorten(0x3f811111, 0x11110ece); //  0x1.1111111110ECEp-7
const S3 = ausWorten(0xbf2a01a0, 0x19db08b8); // -0x1.A01A019DB08B8p-13
const S4 = ausWorten(0x3ec71de2, 0x7b9a7ed9); //  0x1.71DE27B9A7ED9p-19
const S5 = ausWorten(0xbe5addff, 0xc2fcdf59); // -0x1.ADDFFC2FCDF59p-26
const BIG = ausWorten(0x42c80000, 0x00000000); //  0x1.8p45
const HP0 = ausWorten(0x3ff921fb, 0x54442d18); //  0x1.921FB54442D18p0
const HP1 = ausWorten(0x3c91a626, 0x33145c07); //  0x1.1A62633145C07p-54
const MP1 = ausWorten(0x3ff921fb, 0x58000000); //  0x1.921FB58000000p0
const MP2 = ausWorten(0xbe4dde97, 0x3c000000); // -0x1.DDE973C000000p-27
const PP3 = ausWorten(0xbc8cb3b3, 0x98000000); // -0x1.CB3B398000000p-55
const PP4 = ausWorten(0xbacd747f, 0x23e32ed7); // -0x1.d747f23e32ed7p-83
const HPINV = ausWorten(0x3fe45f30, 0x6dc9c883); // 0x1.45F306DC9C883p-1
const TOINT = ausWorten(0x43380000, 0x00000000); // 0x1.8p52
const SN3 = -1.66666666666664880952546298448555e-1;
const SN5 = 8.33333214285722277379541354343671e-3;
const CS2 = 4.99999999999999999999950396842453e-1;
const CS4 = -4.16666666666664434524222570944589e-2;
const CS6 = 1.38888874007937613028114285595617e-3;
function taylorSin(xx, x, dx) {
  const polynom = (((S5 * xx + S4) * xx + S3) * xx + S2) * xx + S1;
  const t = (polynom * x - 0.5 * dx) * xx + dx;
  return x + t;
}
function doCos(x, dx) {
  if (x < 0) dx = -dx;
  const ux = BIG + Math.abs(x);
  x = Math.abs(x) - (ux - BIG) + dx;
  const xx = x * x;
  const s = x + x * xx * (SN3 + xx * SN5);
  const c = xx * (CS2 + xx * (CS4 + xx * CS6));
  const k = niedrigwort(ux) << 2;
  const sn = SINCOSTAB[k];
  const ssn = SINCOSTAB[k + 1];
  const cs = SINCOSTAB[k + 2];
  const ccs = SINCOSTAB[k + 3];
  const cor = ccs - s * ssn - cs * c - sn * s;
  return cs + cor;
}
function doSin(x, dx) {
  const xold = x;
  if (Math.abs(x) < 0.126) return taylorSin(x * x, x, dx);
  if (x <= 0) dx = -dx;
  const ux = BIG + Math.abs(x);
  x = Math.abs(x) - (ux - BIG);
  const xx = x * x;
  const s = x + (dx + x * xx * (SN3 + xx * SN5));
  const c = x * dx + xx * (CS2 + xx * (CS4 + xx * CS6));
  const k = niedrigwort(ux) << 2;
  const sn = SINCOSTAB[k];
  const ssn = SINCOSTAB[k + 1];
  const cs = SINCOSTAB[k + 2];
  const ccs = SINCOSTAB[k + 3];
  const cor = ssn + s * ccs - sn * c + cs * s;
  return copysign(sn + cor, xold);
}
let reduziertA = 0;
let reduziertDA = 0;
function reduziereSinCos(x) {
  const t = x * HPINV + TOINT;
  const xn = t - TOINT;
  const y = x - xn * MP1 - xn * MP2;
  const n = niedrigwort(t) & 3;
  let t1 = xn * PP3;
  const t2 = y - t1;
  let db = y - t2 - t1;
  t1 = xn * PP4;
  const b = t2 - t1;
  db += t2 - b - t1;
  reduziertA = b;
  reduziertDA = db;
  return n;
}
function doSinCos(a, da, n) {
  const ergebnis = n & 1 ? doCos(a, da) : doSin(a, da);
  return n & 2 ? -ergebnis : ergebnis;
}
const BR_T576 = ausWorten(0x63f00000, 0x00000000);
const BR_TM600 = ausWorten(0x1a700000, 0x00000000);
const BR_TM24 = ausWorten(0x3e700000, 0x00000000);
const BR_BIG = ausWorten(0x43380000, 0x00000000);
const BR_BIG1 = ausWorten(0x43580000, 0x00000000);
const BR_HP0 = ausWorten(0x3ff921fb, 0x54442d18);
const BR_HP1 = ausWorten(0x3c91a626, 0x33145c07);
const BR_MP1 = ausWorten(0x3ff921fb, 0x58000000);
const BR_MP2 = ausWorten(0xbe4dde97, 0x40000000);
const BR_SPLIT = 134217729.0; // CN = 2^27 + 1
const BR_TOVERP = [
  10680707.0, 7228996.0, 1387004.0, 2578385.0, 16069853.0, 12639074.0, 9804092.0, 4427841.0, 16666979.0, 11263675.0,
  12935607.0, 2387514.0, 4345298.0, 14681673.0, 3074569.0, 13734428.0, 16653803.0, 1880361.0, 10960616.0, 8533493.0,
  3062596.0, 8710556.0, 7349940.0, 6258241.0, 3772886.0, 3769171.0, 3798172.0, 8675211.0, 12450088.0, 3874808.0,
  9961438.0, 366607.0, 15675153.0, 9132554.0, 7151469.0, 3571407.0, 2607881.0, 12013382.0, 4155038.0, 6285869.0,
  7677882.0, 13102053.0, 15825725.0, 473591.0, 9065106.0, 15363067.0, 6271263.0, 9264392.0, 5636912.0, 4652155.0,
  7056368.0, 13614112.0, 10155062.0, 1944035.0, 9527646.0, 15080200.0, 6658437.0, 6231200.0, 6832269.0, 16767104.0,
  5075751.0, 3212806.0, 1398474.0, 7579849.0, 6349435.0, 12618859.0, 4703257.0, 12806093.0, 14477321.0, 2786137.0,
  12875403.0, 9837734.0, 14528324.0, 13719321.0, 343717.0,
];
function branredTeil(xt) {
  const r = [0, 0, 0, 0, 0, 0];
  let sum = 0;
  let k = (hochwort(xt) >> 20) & 2047;
  k = Math.trunc((k - 450) / 24);
  if (k < 0) k = 0;
  let gor = ausWorten(((hochwort(BR_T576) - ((k * 24) << 20)) >>> 0), niedrigwort(BR_T576) >>> 0);
  for (let i = 0; i < 6; i += 1) {
    r[i] = xt * BR_TOVERP[k + i] * gor;
    gor *= BR_TM24;
  }
  for (let i = 0; i < 3; i += 1) {
    const s = r[i] + BR_BIG - BR_BIG;
    sum += s;
    r[i] -= s;
  }
  let t = 0;
  for (let i = 0; i < 6; i += 1) t += r[5 - i];
  let bb = r[0] - t + r[1] + r[2] + r[3] + r[4] + r[5];
  let s = t + BR_BIG - BR_BIG;
  sum += s;
  t -= s;
  const b = t + bb;
  bb = t - b + bb;
  s = sum + BR_BIG1 - BR_BIG1;
  sum -= s;
  return [b, bb, sum];
}
function branred(x) {
  x *= BR_TM600;
  let t = x * BR_SPLIT;
  const x1 = t - (t - x);
  const x2 = x - x1;
  const [b1, bb1, sum1] = branredTeil(x1);
  const [b2, bb2, sum2] = branredTeil(x2);
  let sum = sum1 + sum2;
  let b = b1 + b2;
  let bb = Math.abs(b1) > Math.abs(b2) ? b1 - b + b2 : b2 - b + b1;
  if (b > 0.5) {
    b -= 1.0;
    sum += 1.0;
  } else if (b < -0.5) {
    b += 1.0;
    sum -= 1.0;
  }
  let s = b + (bb + bb1 + bb2);
  t = b - s + bb + (bb1 + bb2);
  b = s * BR_SPLIT;
  const t1 = b - (b - s);
  const t2 = s - t1;
  b = s * BR_HP0;
  bb = t1 * BR_MP1 - b + t1 * BR_MP2 + t2 * BR_MP1 + (t2 * BR_MP2 + s * BR_HP1 + t * BR_HP0);
  s = b + bb;
  t = b - s + bb;
  reduziertA = s;
  reduziertDA = t;
  return Math.trunc(sum) & 3;
}
function chromiumSin(x) {
  const k = 0x7fffffff & hochwort(x);
  if (k < 0x3e500000) return x;
  if (k < 0x3feb6000) return doSin(x, 0);
  if (k < 0x400368fd) {
    const t = HP0 - Math.abs(x);
    return copysign(doCos(t, HP1), x);
  }
  if (k < 0x419921fb) {
    const n = reduziereSinCos(x);
    return doSinCos(reduziertA, reduziertDA, n);
  }
  if (k < 0x7ff00000) {
    const n = branred(x);
    return doSinCos(reduziertA, reduziertDA, n);
  }
  return x / x;
}
function chromiumCos(x) {
  const k = 0x7fffffff & hochwort(x);
  if (k < 0x3e400000) return 1.0;
  if (k < 0x3feb6000) return doCos(x, 0);
  if (k < 0x400368fd) {
    const y = HP0 - Math.abs(x);
    const a = y + HP1;
    const da = y - a + HP1;
    return doSin(a, da);
  }
  if (k < 0x419921fb) {
    const n = reduziereSinCos(x);
    return doSinCos(reduziertA, reduziertDA, n + 1);
  }
  if (k < 0x7ff00000) {
    const n = branred(x);
    return doSinCos(reduziertA, reduziertDA, n + 1);
  }
  return x / x;
}
const POW_TAB = doublesAusWorten(POW_TAB_WORTE); // je 3: invc, logc, logctail
const EXP_TAB = (() => {
  const out = new Array(EXP_TAB_WORTE.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = (BigInt(EXP_TAB_WORTE[2 * i]) << BI_32) | BigInt(EXP_TAB_WORTE[2 * i + 1]);
  return out;
})();
const [A0, A1, A2, A3, A4, A5, A6] = POW_POLY;
const [C2, C3, C4, C5] = EXP_POLY;
const OFF = BI_X3FE6955500000000;
const SIGN_BIAS = 0x800 << 7;
const MASKE_OBEN32 = BI_XFFFFFFFF00000000; // (-1ULL << 32)
const MASKE_OBEN37 = BI_XFFFFFFFFF8000000; // (-1ULL << 27)
const BITS_EINS = BI_X3FF0000000000000;
const BITS_UNENDLICH = BI_X7FF0000000000000;
const MOD64 = ( wert) => BigInt.asUintN(64, wert);
function top12(x) {
  return Number(asuint64(x) >> BI_52);
}
const TOP12_2HOCHM54 = top12(2 ** -54);
const TOP12_512 = top12(512);
const TOP12_1024 = top12(1024);
function mathOflow(vorzeichen) {
  const y = 2 ** 769;
  return (vorzeichen ? -y : y) * y;
}
function mathUflow(vorzeichen) {
  const y = 2 ** -767;
  return (vorzeichen ? -y : y) * y;
}
let logRest = 0;
function logInline(ix) {
  const tmp = MOD64(ix - OFF);
  const i = Number((tmp >> BI_45) % BI_128);
  const k = Number(BigInt.asIntN(64, tmp) >> BI_52);
  const iz = MOD64(ix - (tmp & (BI_XFFF << BI_52)));
  const z = asdouble(iz);
  const kd = k;
  const invc = POW_TAB[3 * i];
  const logc = POW_TAB[3 * i + 1];
  const logctail = POW_TAB[3 * i + 2];
  const zhi = asdouble((iz + (BI_1 << BI_31)) & MASKE_OBEN32);
  const zlo = z - zhi;
  const rhi = zhi * invc - 1.0;
  const rlo = zlo * invc;
  const r = rhi + rlo;
  const t1 = kd * POW_LN2HI + logc;
  const t2 = t1 + r;
  const lo1 = kd * POW_LN2LO + logctail;
  const lo2 = t1 - t2 + r;
  const ar = A0 * r;
  const ar2 = r * ar;
  const ar3 = r * ar2;
  const arhi = A0 * rhi;
  const arhi2 = rhi * arhi;
  const hi = t2 + arhi2;
  const lo3 = rlo * (ar + arhi);
  const lo4 = t2 - hi + arhi2;
  const p = ar3 * (A1 + r * A2 + ar2 * (A3 + r * A4 + ar2 * (A5 + r * A6)));
  const lo = lo1 + lo2 + lo3 + lo4 + p;
  const y = hi + lo;
  logRest = hi - y + lo;
  return y;
}
function powSonderfall(tmp, sbits, ki) {
  if ((ki & BI_X80000000) === BI_0) {
    const scale = asdouble(MOD64(sbits - (BI_1009 << BI_52)));
    return 2 ** 1009 * (scale + scale * tmp);
  }
  sbits = MOD64(sbits + (BI_1022 << BI_52));
  const scale = asdouble(sbits);
  let y = scale + scale * tmp;
  if (Math.abs(y) < 1.0) {
    let eins = 1.0;
    if (y < 0.0) eins = -1.0;
    let lo = scale - y + scale * tmp;
    const hi = eins + y;
    lo = eins - hi + y + lo;
    y = hi + lo - eins;
    if (y === 0.0) y = asdouble(sbits & BI_X8000000000000000);
  }
  return 2 ** -1022 * y;
}
function expInline(x, xtail, vorzeichenBias) {
  let abstop = top12(x) & 0x7ff;
  if (((abstop - TOP12_2HOCHM54) >>> 0) >= ((TOP12_512 - TOP12_2HOCHM54) >>> 0)) {
    if (((abstop - TOP12_2HOCHM54) >>> 0) >= 0x80000000) {
      const eins = 1.0 + x;
      return vorzeichenBias ? -eins : eins;
    }
    if (abstop >= TOP12_1024) {
      if (asuint64(x) >> BI_63) return mathUflow(vorzeichenBias);
      return mathOflow(vorzeichenBias);
    }
    abstop = 0;
  }
  const z = EXP_INVLN2N * x;
  let kd = z + EXP_SHIFT;
  const ki = asuint64(kd);
  kd -= EXP_SHIFT;
  let r = x + kd * EXP_NEGLN2HIN + kd * EXP_NEGLN2LON;
  r += xtail;
  const idx = 2 * Number(ki % BI_128);
  const top = MOD64((ki + BigInt(vorzeichenBias)) << BI_45);
  const tail = asdouble(EXP_TAB[idx]);
  const sbits = MOD64(EXP_TAB[idx + 1] + top);
  const r2 = r * r;
  const tmp = tail + r + r2 * (C2 + r * C3) + r2 * r2 * (C4 + r * C5);
  if (abstop === 0) return powSonderfall(tmp, sbits, ki);
  const scale = asdouble(sbits);
  return scale + scale * tmp;
}
function checkint(iy) {
  const e = Number((iy >> BI_52) & BI_X7FF);
  if (e < 0x3ff) return 0;
  if (e > 0x3ff + 52) return 2;
  if (iy & ((BI_1 << BigInt(0x3ff + 52 - e)) - BI_1)) return 0;
  if (iy & (BI_1 << BigInt(0x3ff + 52 - e))) return 1;
  return 2;
}
function zeroinfnan(i) {
  return MOD64(BI_2 * i - BI_1) >= MOD64(BI_2 * BITS_UNENDLICH - BI_1);
}
function glibcPow(x, y) {
  let vorzeichenBias = 0;
  let ix = asuint64(x);
  const iy = asuint64(y);
  let topx = top12(x);
  const topy = top12(y);
  if (((topx - 0x001) >>> 0) >= 0x7ff - 0x001 || (((topy & 0x7ff) - 0x3be) >>> 0) >= 0x43e - 0x3be) {
    if (zeroinfnan(iy)) {
      if (MOD64(BI_2 * iy) === BI_0) return 1.0;
      if (ix === BITS_EINS) return 1.0;
      if (MOD64(BI_2 * ix) > MOD64(BI_2 * BITS_UNENDLICH) || MOD64(BI_2 * iy) > MOD64(BI_2 * BITS_UNENDLICH)) return x + y;
      if (MOD64(BI_2 * ix) === MOD64(BI_2 * BITS_EINS)) return 1.0;
      if ((MOD64(BI_2 * ix) < MOD64(BI_2 * BITS_EINS)) === !(iy >> BI_63)) return 0.0;
      return y * y;
    }
    if (zeroinfnan(ix)) {
      let x2 = x * x;
      if (ix >> BI_63 && checkint(iy) === 1) {
        x2 = -x2;
        vorzeichenBias = 1;
      }
      if (MOD64(BI_2 * ix) === BI_0 && iy >> BI_63) return (vorzeichenBias ? -1.0 : 1.0) / 0.0;
      return iy >> BI_63 ? 1 / x2 : x2;
    }
    if (ix >> BI_63) {
      const yint = checkint(iy);
      if (yint === 0) return NaN;
      if (yint === 1) vorzeichenBias = SIGN_BIAS;
      ix &= BI_X7FFFFFFFFFFFFFFF;
      topx &= 0x7ff;
    }
    if ((((topy & 0x7ff) - 0x3be) >>> 0) >= 0x43e - 0x3be) {
      if (ix === BITS_EINS) return 1.0;
      if ((topy & 0x7ff) < 0x3be) return ix > BITS_EINS ? 1.0 + y : 1.0 - y;
      return (ix > BITS_EINS) === topy < 0x800 ? mathOflow(0) : mathUflow(0);
    }
    if (topx === 0) {
      ix = asuint64(x * 2 ** 52);
      ix &= BI_X7FFFFFFFFFFFFFFF;
      ix -= BI_52 << BI_52;
    }
  }
  const hi = logInline(ix);
  const lo = logRest;
  const yhi = asdouble(iy & MASKE_OBEN37);
  const ylo = y - yhi;
  const lhi = asdouble(asuint64(hi) & MASKE_OBEN37);
  const llo = hi - lhi + lo;
  const ehi = yhi * lhi;
  const elo = ylo * lhi + y * llo;
  return expInline(ehi, elo, vorzeichenBias);
}
function chromiumPow(x, y) {
  if (Number.isNaN(y)) return NaN;
  if ((y === Infinity || y === -Infinity) && (x === 1 || x === -1)) return NaN;
  if (y === 2) return x * x;
  if (y === 0.5) {
    if (x === Infinity || x === -Infinity) return Infinity;
    return Math.sqrt(x + 0);
  }
  return glibcPow(x, y);
}
      return {sin:(x)=>chromiumSin(Number(x)), cos:(x)=>chromiumCos(Number(x)), pow:(x,y)=>chromiumPow(Number(x),Number(y))};
    })();
    const fd=(()=>{
const puffer = new ArrayBuffer(8);
const f64 = new Float64Array(puffer);
const u32 = new Uint32Array(puffer);
f64[0] = 1;
const HOCH = u32[1] === 0x3ff00000 ? 1 : 0;
const NIEDRIG = 1 - HOCH;
function hi(x) {
  f64[0] = x;
  return u32[HOCH] | 0;
}
function lo(x) {
  f64[0] = x;
  return u32[NIEDRIG] >>> 0;
}
function doppel(h, l) {
  u32[HOCH] = h >>> 0;
  u32[NIEDRIG] = l >>> 0;
  return f64[0];
}
function mitHoch(x, h) {
  return doppel(h, lo(x));
}
function ohneNiedrig(x) {
  return doppel(hi(x), 0);
}
const ATANHI = [4.6364760900080609352e-1, 7.85398163397448278999e-1, 9.8279372324732905408e-1, 1.57079632679489655800];
const ATANLO = [2.2698777452961687092e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
const AT = [
  3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.1111110405462355788e-1,
  9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2,
  4.97687799461593236017e-2, -3.6531572744216915527e-2, 1.62858201153657823623e-2,
];
function atan(x) {
  const hx = hi(x);
  const ix = hx & 0x7fffffff;
  let id;
  if (ix >= 0x44100000) {
    if (ix > 0x7ff00000 || (ix === 0x7ff00000 && lo(x) !== 0)) return x + x;
    return hx > 0 ? ATANHI[3] + ATANLO[3] : -ATANHI[3] - ATANLO[3];
  }
  if (ix < 0x3fdc0000) {
    if (ix < 0x3e400000) return x;
    id = -1;
  } else {
    x = Math.abs(x);
    if (ix < 0x3ff30000) {
      if (ix < 0x3fe60000) {
        id = 0;
        x = (2.0 * x - 1) / (2 + x);
      } else {
        id = 1;
        x = (x - 1) / (x + 1);
      }
    } else if (ix < 0x40038000) {
      id = 2;
      x = (x - 1.5) / (1 + 1.5 * x);
    } else {
      id = 3;
      x = -1.0 / x;
    }
  }
  const z = x * x;
  const w = z * z;
  const s1 = z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10])))));
  const s2 = w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9]))));
  if (id < 0) return x - x * (s1 + s2);
  const r = ATANHI[id] - (x * (s1 + s2) - ATANLO[id] - x);
  return hx < 0 ? -r : r;
}
const PI_O_4 = 7.8539816339744827900e-1;
const PI_O_2 = 1.5707963267948965580;
const PI = 3.1415926535897931160;
const PI_LO = 1.2246467991473531772e-16;
function atan2(y, x) {
  if (Number.isNaN(x) || Number.isNaN(y)) return x + y;
  const hx = hi(x);
  const lx = lo(x);
  const ix = hx & 0x7fffffff;
  const hy = hi(y);
  const ly = lo(y);
  const iy = hy & 0x7fffffff;
  if (x === 1) return atan(y);
  const m = ((hy >> 31) & 1) | ((hx >> 30) & 2);
  if ((iy | ly) === 0) {
    if (m === 0 || m === 1) return y;
    return m === 2 ? PI : -PI;
  }
  if ((ix | lx) === 0) return hy < 0 ? -PI_O_2 : PI_O_2;
  if (ix === 0x7ff00000) {
    if (iy === 0x7ff00000) return [PI_O_4, -PI_O_4, 3.0 * PI_O_4, -3.0 * PI_O_4][m];
    return [0, -0, PI, -PI][m];
  }
  if (iy === 0x7ff00000) return hy < 0 ? -PI_O_2 : PI_O_2;
  const k = (iy - ix) >> 20;
  let z;
  let mm = m;
  if (k > 60) {
    z = PI_O_2 + 0.5 * PI_LO;
    mm &= 1;
  } else if (hx < 0 && k < -60) z = 0.0;
  else z = atan(Math.abs(y / x));
  switch (mm) {
    case 0:
      return z;
    case 1:
      return -z;
    case 2:
      return PI - (z - PI_LO);
    default:
      return z - PI_LO - PI;
  }
}
const PIO2_HI = 1.57079632679489655800;
const PIO2_LO = 6.12323399573676603587e-17;
const PIO4_HI = 7.85398163397448278999e-1;
const PS = [1.66666666666666657415e-1, -3.25565818622400915405e-1, 2.01212532134862925881e-1, -4.00555345006794114027e-2, 7.91534994289814532176e-4, 3.47933107596021167570e-5];
const QS = [-2.40339491173441421878, 2.02094576023350569471, -6.88283971605453293030e-1, 7.70381505559019352791e-2];
function asinPoly(t) {
  const p = t * (PS[0] + t * (PS[1] + t * (PS[2] + t * (PS[3] + t * (PS[4] + t * PS[5])))));
  const q = 1 + t * (QS[0] + t * (QS[1] + t * (QS[2] + t * QS[3])));
  return p / q;
}
function asin(x) {
  const hx = hi(x);
  const ix = hx & 0x7fffffff;
  if (ix >= 0x3ff00000) {
    if (((ix - 0x3ff00000) | lo(x)) === 0) return x * PIO2_HI + x * PIO2_LO;
    return NaN;
  }
  if (ix < 0x3fe00000) {
    if (ix < 0x3e400000) return x;
    const t = x * x;
    return x + x * asinPoly(t);
  }
  let w = 1 - Math.abs(x);
  let t = w * 0.5;
  let r = asinPoly(t);
  const s = Math.sqrt(t);
  if (ix >= 0x3fef3333) {
    t = PIO2_HI - (2.0 * (s + s * r) - PIO2_LO);
  } else {
    w = ohneNiedrig(s);
    const c = (t - w * w) / (s + w);
    const p = 2.0 * s * r - (PIO2_LO - 2.0 * c);
    const q = PIO4_HI - 2.0 * w;
    t = PIO4_HI - (p - q);
  }
  return hx > 0 ? t : -t;
}
function acos(x) {
  const hx = hi(x);
  const ix = hx & 0x7fffffff;
  if (ix >= 0x3ff00000) {
    if (((ix - 0x3ff00000) | lo(x)) === 0) return hx > 0 ? 0 : PI + 2.0 * PIO2_LO;
    return NaN;
  }
  if (ix < 0x3fe00000) {
    if (ix <= 0x3c600000) return PIO2_HI + PIO2_LO;
    const r = asinPoly(x * x);
    return PIO2_HI - (x - (PIO2_LO - x * r));
  }
  if (hx < 0) {
    const z = (1 + x) * 0.5;
    const s = Math.sqrt(z);
    const w = asinPoly(z) * s - PIO2_LO;
    return PI - 2.0 * (s + w);
  }
  const z = (1 - x) * 0.5;
  const s = Math.sqrt(z);
  const df = ohneNiedrig(s);
  const c = (z - df * df) / (s + df);
  const w = asinPoly(z) * s + c;
  return 2.0 * (df + w);
}
const LN2_HI = 6.93147180369123816490e-1;
const LN2_LO = 1.90821492927058770002e-10;
const INVLN2 = 1.44269504088896338700;
const O_SCHWELLE = 7.09782712893383973877e2;
const P1 = 1.66666666666666019037e-1;
const P2 = -2.77777777770155933842e-3;
const P3 = 6.61375632143793436117e-5;
const P4 = -1.65339022054652515390e-6;
const P5 = 4.13813679705723846039e-8;
const E = 2.718281828459045;
const ZWEI_HOCH_1023 = 8.98846567431158e307;
const TWOM1000 = 9.33263618503218878990e-302;
function exp(x) {
  let hx = hi(x);
  const xsb = (hx >>> 31) & 1;
  hx &= 0x7fffffff;
  if (hx >= 0x40862e42) {
    if (hx >= 0x7ff00000) {
      if (((hx & 0xfffff) | lo(x)) !== 0) return x + x;
      return xsb === 0 ? x : 0.0;
    }
    if (x > O_SCHWELLE) return Infinity;
    if (x < -7.45133219101941108420e2) return 0;
  }
  let h = 0;
  let l = 0;
  let k = 0;
  if (hx > 0x3fd62e42) {
    if (hx < 0x3ff0a2b2) {
      if (x === 1.0) return E;
      h = x - (xsb ? -LN2_HI : LN2_HI);
      l = xsb ? -LN2_LO : LN2_LO;
      k = 1 - xsb - xsb;
    } else {
      k = (INVLN2 * x + (xsb ? -0.5 : 0.5)) | 0;
      h = x - k * LN2_HI;
      l = k * LN2_LO;
    }
    x = h - l;
  } else if (hx < 0x3e300000) {
    return 1 + x;
  }
  const t = x * x;
  const zweiK = k >= -1021 ? doppel(0x3ff00000 + (k << 20), 0) : doppel(0x3ff00000 + ((k + 1000) << 20), 0);
  const c = x - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
  if (k === 0) return 1 - ((x * c) / (c - 2.0) - x);
  const y = 1 - (l - (x * c) / (2.0 - c) - h);
  if (k >= -1021) {
    if (k === 1024) return y * 2.0 * ZWEI_HOCH_1023;
    return y * zweiK;
  }
  return y * zweiK * TWOM1000;
}
const TWO54 = 1.80143985094819840000e16;
const LG1 = 6.666666666666735130e-1;
const LG2 = 3.999999999940941908e-1;
const LG3 = 2.857142874366239149e-1;
const LG4 = 2.222219843214978396e-1;
const LG5 = 1.818357216161805012e-1;
const LG6 = 1.531383769920937332e-1;
const LG7 = 1.479819860511658591e-1;
function log(x) {
  let hx = hi(x);
  const lx = lo(x);
  let k = 0;
  if (hx < 0x00100000) {
    if (((hx & 0x7fffffff) | lx) === 0) return -Infinity;
    if (hx < 0) return NaN;
    k -= 54;
    x *= TWO54;
    hx = hi(x);
  }
  if (hx >= 0x7ff00000) return x + x;
  k += (hx >> 20) - 1023;
  hx &= 0x000fffff;
  let i = (hx + 0x95f64) & 0x100000;
  x = mitHoch(x, hx | (i ^ 0x3ff00000));
  k += i >> 20;
  const f = x - 1.0;
  if ((0x000fffff & (2 + hx)) < 3) {
    if (f === 0) return k === 0 ? 0 : k * LN2_HI + k * LN2_LO;
    const R = f * f * (0.5 - 0.33333333333333333 * f);
    return k === 0 ? f - R : k * LN2_HI - (R - k * LN2_LO - f);
  }
  const s = f / (2.0 + f);
  const dk = k;
  const z = s * s;
  i = hx - 0x6147a;
  const w = z * z;
  const j = 0x6b851 - hx;
  const t1 = w * (LG2 + w * (LG4 + w * LG6));
  const t2 = z * (LG1 + w * (LG3 + w * (LG5 + w * LG7)));
  i |= j;
  const R = t2 + t1;
  if (i > 0) {
    const hfsq = 0.5 * f * f;
    if (k === 0) return f - (hfsq - s * (hfsq + R));
    return dk * LN2_HI - (hfsq - (s * (hfsq + R) + dk * LN2_LO) - f);
  }
  if (k === 0) return f - s * (f - R);
  return dk * LN2_HI - (s * (f - R) - dk * LN2_LO - f);
}
function log2(x) {
  return log(x) / Math.LN2;
}
const Q1 = -3.33333333333331316428e-2;
const Q2 = 1.58730158725481460165e-3;
const Q3 = -7.93650757867487942473e-5;
const Q4 = 4.00821782732936239552e-6;
const Q5 = -2.01099218183624371326e-7;
function expm1(x) {
  let y;
  let h;
  let l;
  let c = 0;
  let k;
  let hx = hi(x);
  const xsb = hx & 0x80000000;
  hx &= 0x7fffffff;
  if (hx >= 0x4043687a) {
    if (hx >= 0x40862e42) {
      if (hx >= 0x7ff00000) {
        if (((hx & 0xfffff) | lo(x)) !== 0) return x + x;
        return xsb === 0 ? x : -1.0;
      }
      if (x > O_SCHWELLE) return Infinity;
    }
    if (xsb !== 0) return -1.0;
  }
  if (hx > 0x3fd62e42) {
    if (hx < 0x3ff0a2b2) {
      if (xsb === 0) {
        h = x - LN2_HI;
        l = LN2_LO;
        k = 1;
      } else {
        h = x + LN2_HI;
        l = -LN2_LO;
        k = -1;
      }
    } else {
      k = (INVLN2 * x + (xsb === 0 ? 0.5 : -0.5)) | 0;
      const t = k;
      h = x - t * LN2_HI;
      l = t * LN2_LO;
    }
    x = h - l;
    c = h - x - l;
  } else if (hx < 0x3c900000) {
    return x;
  } else k = 0;
  const hfx = 0.5 * x;
  const hxs = x * hfx;
  const r1 = 1 + hxs * (Q1 + hxs * (Q2 + hxs * (Q3 + hxs * (Q4 + hxs * Q5))));
  let t = 3.0 - r1 * hfx;
  let e = hxs * ((r1 - t) / (6.0 - x * t));
  if (k === 0) return x - (x * e - hxs);
  const zweiK = doppel(0x3ff00000 + (k << 20), 0);
  e = x * (e - c) - c;
  e -= hxs;
  if (k === -1) return 0.5 * (x - e) - 0.5;
  if (k === 1) {
    if (x < -0.25) return -2.0 * (e - (x + 0.5));
    return 1 + 2.0 * (x - e);
  }
  if (k <= -2 || k > 56) {
    y = 1 - (e - x);
    if (k === 1024) y = y * 2.0 * ZWEI_HOCH_1023;
    else y *= zweiK;
    return y - 1;
  }
  if (k < 20) {
    t = doppel(0x3ff00000 - (0x200000 >> k), 0);
    y = t - (e - x);
    y *= zweiK;
  } else {
    t = doppel((0x3ff - k) << 20, 0);
    y = x - (e + t);
    y += 1;
    y *= zweiK;
  }
  return y;
}
function tanh(x) {
  const jx = hi(x);
  const ix = jx & 0x7fffffff;
  if (ix >= 0x7ff00000) return jx >= 0 ? 1 / x + 1 : 1 / x - 1;
  let z;
  if (ix < 0x40360000) {
    if (ix < 0x3e300000) return x;
    if (ix >= 0x3ff00000) {
      const t = expm1(2 * Math.abs(x));
      z = 1 - 2 / (t + 2);
    } else {
      const t = expm1(-2 * Math.abs(x));
      z = -t / (t + 2);
    }
  } else z = 1;
  return jx >= 0 ? z : -z;
}
const T = [
  3.33333333333334091986e-1, 1.33333333333201242699e-1, 5.39682539762260521972e-2, 2.18694882948595424599e-2,
  8.86323982359930005737e-3, 3.59207910759131235356e-3, 1.45620945432529025516e-3, 5.88041240820264096874e-4,
  2.46463134818469906812e-4, 7.81794442939557092300e-5, 7.14072491382608190305e-5, -1.85586374855275456654e-5,
  2.59073051863633712884e-5,
];
const PIO4 = 7.85398163397448278999e-1;
const PIO4LO = 3.06161699786838301793e-17;
function kernelTan(x, y, iy) {
  let z;
  let w;
  const hx = hi(x);
  const ix = hx & 0x7fffffff;
  if (ix < 0x3e300000) {
    if ((x | 0) === 0) {
      if ((ix | lo(x) | (iy + 1)) === 0) return 1 / Math.abs(x);
      if (iy === 1) return x;
      w = x + y;
      const z2 = ohneNiedrig(w);
      const v2 = y - (z2 - x);
      const a2 = -1 / w;
      const t2 = ohneNiedrig(a2);
      const s2 = 1 + t2 * z2;
      return t2 + a2 * (s2 + t2 * v2);
    }
  }
  if (ix >= 0x3fe59428) {
    if (hx < 0) {
      x = -x;
      y = -y;
    }
    z = PIO4 - x;
    w = PIO4LO - y;
    x = z + w;
    y = 0.0;
  }
  z = x * x;
  w = z * z;
  let r = T[1] + w * (T[3] + w * (T[5] + w * (T[7] + w * (T[9] + w * T[11]))));
  let v = z * (T[2] + w * (T[4] + w * (T[6] + w * (T[8] + w * (T[10] + w * T[12])))));
  let s = z * x;
  r = y + z * (s * (r + v) + y);
  r += T[0] * s;
  w = x + r;
  if (ix >= 0x3fe59428) {
    v = iy;
    return (1 - ((hx >> 30) & 2)) * (v - 2.0 * (x - ((w * w) / (w + v) - r)));
  }
  if (iy === 1) return w;
  z = ohneNiedrig(w);
  v = r - (z - x);
  const a = -1.0 / w;
  const t = ohneNiedrig(a);
  s = 1.0 + t * z;
  return t + a * (s + t * v);
}
function tan(x) {
  const ix = hi(x) & 0x7fffffff;
  if (ix <= 0x3fe921fb) return kernelTan(x, 0, 1);
  if (ix >= 0x7ff00000) return x - x;
  const n = Math.round(x * 6.36619772367581382433e-1);
  let r = x - n * 1.57079632673412561417;
  let w = n * 6.07710050650619224932e-11;
  let y0 = r - w;
  const j = ix >> 20;
  if (j - ((hi(y0) >> 20) & 0x7ff) > 16) {
    let t = r;
    w = n * 6.07710050630396597660e-11;
    r = t - w;
    w = n * 2.02226624879595063154e-21 - (t - r - w);
    y0 = r - w;
    if (j - ((hi(y0) >> 20) & 0x7ff) > 49) {
      t = r;
      w = n * 2.02226624871116645580e-21;
      r = t - w;
      w = n * 8.47842766036889956997e-32 - (t - r - w);
      y0 = r - w;
    }
  }
  const y1 = r - y0 - w;
  return kernelTan(y0, y1, 1 - ((n & 1) << 1));
}
function hypot(...werte) {
  const n = werte.length;
  let max = 0;
  let unendlich = false;
  let nan = false;
  const betraege = new Array(n);
  for (let i = 0; i < n; i += 1) {
    const a = Math.abs(Number(werte[i]));
    betraege[i] = a;
    if (a === Infinity) unendlich = true;
    else if (a !== a) nan = true;
    else if (a > max) max = a;
  }
  if (unendlich) return Infinity;
  if (nan) return NaN;
  if (max === 0) return 0;
  let summe = 0;
  let ausgleich = 0;
  for (let i = 0; i < n; i += 1) {
    const q = betraege[i] / max;
    const s = q * q - ausgleich;
    const vor = summe + s;
    ausgleich = vor - summe - s;
    summe = vor;
  }
  return Math.sqrt(summe) * max;
}
      return {atan, atan2, asin, acos, exp, log, log2, expm1, tanh, tan, hypot};
    })();
    const M={};
    for(const k of Object.getOwnPropertyNames(G))M[k]=G[k];
    Object.assign(M,fd,chr);
    M.random=()=>G.random();
    return M;
  }
