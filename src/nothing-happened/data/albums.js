// Other people's photo albums, opened on their phones. Separate from the
// player's own phone (data/phone.js): nothing here is saved as theirs.
// Every photo says in words what it shows, umbrella colours included, so no
// one needs to tell colours apart to find the right one.
export const ALBUMS = {
  grandma: {
    owner: '할머니',
    title: '할머니의 사진첩',
    event: 'event_grandmother_photo_2026',
    answer: 'yellow-umbrella',
    // what grandma says when it is not the one (the first line is always said)
    wrong: ['아니, 그 사진 말고...'],
    photos: [
      { id: 'family-dinner', art: 'album/dinner', date: '2025. 9. 6.', alt: '식탁에 둘러앉은 가족. 반찬 접시 네 개.', near: '이건 추석 때. 그날 다들 많이 먹었지.' },
      { id: 'sunny-playground', art: 'album/sunny-playground', date: '2026. 5. 3.', alt: '해가 쨍한 놀이터. 미끄럼틀과 그네. 사람은 없다.', near: '이건 날이 맑잖아. 그날은 비가 왔어.' },
      { id: 'rainy-alley', art: 'album/rainy-alley', date: '2026. 6. 21.', alt: '비 오는 골목. 젖은 길과 담벼락. 우산도 사람도 없다.', near: '비는 오는데... 놀이터가 아니네.' },
      { id: 'red-umbrella', art: 'album/red-umbrella', date: '2026. 7. 2.', alt: '비 오는 놀이터. 하늘색 옷을 입은 아이가 빨간 우산을 쓰고 있다.', near: '이건 옆집 애야. 우산 색이 다르잖아.' },
      { id: 'yellow-store', art: 'album/yellow-store', date: '2026. 7. 9.', alt: '비 오는 날 편의점 앞. 분홍 옷을 입은 아이가 노란 우산을 쓰고 있다.', near: '노란 우산은 맞는데, 여기는 가게 앞이네.' },
      { id: 'yellow-umbrella', art: 'album/yellow-umbrella', date: '2026. 7. 9.', alt: '비 오는 놀이터. 분홍 옷을 입은 아이가 노란 우산을 쓰고 미끄럼틀 옆에 서 있다.' },
      { id: 'yellow-sunny', art: 'album/yellow-sunny', date: '2026. 8. 15.', alt: '해가 쨍한 놀이터. 분홍 옷을 입은 아이가 접은 노란 우산을 들고 있다.', near: '노란 우산이긴 한데... 그날은 비가 왔어.' },
      { id: 'blurry', art: 'album/blurry', date: '2026. 10. 2.', alt: '흔들려서 잘 보이지 않는 사진. 담벼락과 하늘 같은 것.', near: '이건 손이 떨렸나 보네.' },
      { id: 'drawing', art: 'album/drawing', date: '2026. 11. 30.', alt: '아이가 그린 그림. 보라색 할머니와 노란 옷의 아이, 해.', near: '이건 얘가 그려 준 거. 나라고.' },
    ],
  },
}
