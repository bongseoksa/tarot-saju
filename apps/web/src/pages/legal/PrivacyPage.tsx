import { DraftNote, LegalLayout } from "./LegalLayout";

// Source of truth for the privacy policy (docs/legal/privacy-policy.md points here).
// Every statement must match the code; see the file references in docs/legal/privacy-policy.md.
export default function PrivacyPage() {
  return (
    <LegalLayout title="개인정보처리방침">
      <p>
        점하나(이하 &quot;서비스&quot;)는 「개인정보 보호법」 등 관련 법령을 지키며, 서비스가 다루는
        정보와 처리 방법을 아래와 같이 알립니다.
      </p>

      <h2>1. 처리하는 정보</h2>
      <p>
        서비스는 회원가입이 없고, 이름, 연락처, 생년월일 같은 정보를 입력받지 않습니다. 이용
        과정에서 아래 정보가 생기거나 전달됩니다.
      </p>
      <table>
        <thead>
          <tr>
            <th>항목</th>
            <th>목적</th>
            <th>처리 주체</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>이용 기록(화면 방문, 버튼 사용, 선택한 테마, 앱 버전)</td>
            <td>이용 통계, 서비스 개선</td>
            <td>Google Tag Manager를 거쳐 Google Analytics 4</td>
          </tr>
          <tr>
            <td>무작위 방문자 ID, 세션 ID(이름, 기기와 연결되지 않은 임의 문자열)</td>
            <td>방문, 재방문 집계</td>
            <td>Google Tag Manager를 거쳐 Google Analytics 4</td>
          </tr>
          <tr>
            <td>IP 주소, 브라우저, 기기 정보, 쿠키</td>
            <td>Google이 통계 도구를 운영하며 자동으로 수집</td>
            <td>Google</td>
          </tr>
          <tr>
            <td>뽑은 카드(테마, 카드 번호, 자리, 정역방향)</td>
            <td>AI 해석 생성(2장)</td>
            <td>서비스 서버</td>
          </tr>
          <tr>
            <td>공유한 결과(테마, 카드, 해석 문장, 한 줄 요약)</td>
            <td>공유 링크 제공(3장)</td>
            <td>서비스 서버(Supabase)</td>
          </tr>
        </tbody>
      </table>
      <DraftNote>
        Google Tag Manager 컨테이너에 실제로 연결된 도구 목록은 출시 전에 확인해 이 표와 맞춥니다.
      </DraftNote>

      <h2>2. AI 해석 생성</h2>
      <p>
        결과 화면의 &quot;종합 조언&quot;과 한 줄 요약은 AI 해석 생성 과정을 거칩니다. 카드별 해석은
        미리 쓴 문장이라 이 과정을 거치지 않습니다.
      </p>
      <ol>
        <li>
          브라우저는 선택한 테마와 뽑은 카드 번호, 카드 자리, 정역방향만 서비스 서버로 보냅니다.
          이용자가 직접 쓴 글이나 개인정보는 보내지 않습니다.
        </li>
        <li>
          서버는 이 값과 카드 설명을 합쳐 요청문을 만들고, 언어 모델(Ollama로 실행하는 오픈 모델)에
          보내 해석을 받습니다.
        </li>
        <li>서버는 해석 요청과 결과를 따로 저장하지 않습니다.</li>
      </ol>
      <DraftNote>
        언어 모델을 실행하는 장소(자체 서버 또는 [외부 업체 이름])와 국외 이전 여부는 출시 전에
        확정해 적습니다.
      </DraftNote>

      <h2>3. 결과 공유</h2>
      <p>
        &quot;공유하기&quot;를 누를 때만 그 결과(테마, 카드, 해석 문장, 한 줄 요약)가 서비스 서버에
        저장됩니다. 링크를 아는 사람은 누구나 볼 수 있고, 저장 후 30일이 지나면 링크로 열리지
        않습니다.
      </p>
      <DraftNote>30일이 지난 공유 기록을 서버에서 지우는 절차는 출시 전에 정해 적습니다.</DraftNote>

      <h2>4. 이용자 기기에 저장되는 정보</h2>
      <p>아래 정보는 이용자 브라우저 저장소에 저장됩니다.</p>
      <ul>
        <li>타로 결과 기록(최대 20건): 기기에만 저장되고 서버로 보내지 않습니다.</li>
        <li>무작위 방문자 ID, 세션 ID: 1장의 이용 기록과 함께 Google Tag Manager로 전달됩니다.</li>
        <li>이번 방문에서 점을 본 횟수: 광고 노출 간격 계산에만 쓰고, 창을 닫으면 지워집니다.</li>
      </ul>
      <p>
        결과 기록은 압축하고 변환해 저장하지만, 변환 키가 앱 코드에 들어 있어 암호화로 보호되지
        않습니다. 같은 기기와 브라우저를 쓰는 사람은 기록을 볼 수 있습니다.
      </p>

      <h2>5. 보유 기간</h2>
      <ul>
        <li>이용 기록: Google Analytics 4 보존 설정에 따릅니다([보존 기간, 출시 전 확인]).</li>
        <li>공유한 결과: 저장 후 30일까지 링크로 제공합니다.</li>
        <li>기기에 저장된 정보: 이용자가 브라우저 데이터를 지울 때까지 남습니다.</li>
      </ul>

      <h2>6. 제3자 제공과 처리 위탁</h2>
      <p>서비스는 이용자의 개인정보를 제3자에게 팔거나 제공하지 않습니다. 아래 업체가 서비스 운영을 돕습니다.</p>
      <table>
        <thead>
          <tr>
            <th>업체</th>
            <th>하는 일</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Google(Tag Manager, Analytics 4)</td>
            <td>
              이용 통계.{" "}
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                Google 개인정보처리방침
              </a>
            </td>
          </tr>
          <tr>
            <td>Supabase</td>
            <td>서버 운영, AI 해석 요청 처리, 공유 결과 저장</td>
          </tr>
          <tr>
            <td>[언어 모델 실행 업체, 해당 시]</td>
            <td>AI 해석 생성</td>
          </tr>
        </tbody>
      </table>
      <DraftNote>위탁 업체의 서버 위치(국외 이전 항목)는 전문가 확인 후 적습니다.</DraftNote>

      <h2>7. 쿠키와 광고</h2>
      <ul>
        <li>Google Analytics 4가 쿠키를 씁니다. 브라우저 설정에서 쿠키를 막거나 지울 수 있습니다.</li>
        <li>
          지금은 광고 자리만 있고 광고 도구는 연결되어 있지 않습니다. 광고(예: Google AdSense)를
          연결하기 전에 수집 항목과 맞춤 광고 거부 방법을 이 방침에 적습니다.
        </li>
      </ul>

      <h2>8. 이용자의 권리</h2>
      <ul>
        <li>
          브라우저의 사이트 데이터 삭제로 기기에 저장된 결과 기록과 방문자 ID를 지울 수 있습니다.
          (앱 안의 기록 삭제 버튼은 아직 없습니다.)
        </li>
        <li>공유한 결과의 삭제 요청은 아래 연락처로 받습니다.</li>
      </ul>

      <h2>9. 만 14세 미만 아동</h2>
      <p>서비스는 이용자에게 개인정보를 입력받지 않습니다. [초안: 아동 이용 관련 문구, 전문가 확인 후 확정]</p>

      <h2>10. 안전성 확보 조치</h2>
      <ul>
        <li>서비스 서버와의 통신에 HTTPS를 씁니다.</li>
        <li>공유 결과에는 이용자를 알아볼 수 있는 정보가 들어가지 않습니다.</li>
      </ul>

      <h2>11. 개인정보 보호책임자</h2>
      <ul>
        <li>이름: [이름]</li>
        <li>이메일: [이메일]</li>
      </ul>

      <h2>12. 방침 변경</h2>
      <p>방침을 바꾸면 시행일 7일 전에 서비스 안에 공지합니다. 중요한 변경은 30일 전에 공지합니다.</p>
    </LegalLayout>
  );
}
