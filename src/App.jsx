import { useEffect, useMemo, useRef, useState } from "react";
import "ol/ol.css";
import "./App.css";

import Map from "ol/Map";
import View from "ol/View";
import TileLayer from "ol/layer/Tile";
import XYZ from "ol/source/XYZ";
import VectorSource from "ol/source/Vector";
import VectorLayer from "ol/layer/Vector";
import Feature from "ol/Feature";
import Point from "ol/geom/Point";
import { Style, Circle, Fill, Stroke } from "ol/style";
import { fromLonLat, toLonLat } from "ol/proj";

function getUnitCost(capacity) {
  const kw = Number(capacity || 0);

  if (kw >= 10 && kw <= 45) return 1427167;
  if (kw >= 46 && kw <= 65) return 1294000;
  if (kw >= 66 && kw <= 90) return 1162667;
  if (kw >= 91 && kw <= 1000) return 1092000;

  return 0;
}

function App() {
  const mapRef = useRef(null);
  const mapObj = useRef(null);
  const markerSourceRef = useRef(null);

  const [address, setAddress] = useState("");
  const [selectedAddress, setSelectedAddress] = useState("");
  const [coords, setCoords] = useState(null);

  const [plantCapacity, setPlantCapacity] = useState(50);
  const [monthlyRevenue, setMonthlyRevenue] = useState(6500000);

  const [lineCapacity, setLineCapacity] = useState("");
  const [substation, setSubstation] = useState("");
  const [gridStatus, setGridStatus] = useState("확인필요");
  const [kepcoMemo, setKepcoMemo] = useState("");

  const [landUse, setLandUse] = useState("");
  const [landCategory, setLandCategory] = useState("");
  const [landArea, setLandArea] = useState("");
  const [officialPrice, setOfficialPrice] = useState("");

  const unitCost = useMemo(() => getUnitCost(plantCapacity), [plantCapacity]);

  const biz = useMemo(() => {
    const totalCost = Number(plantCapacity || 0) * unitCost;
    const annualRevenue = Number(monthlyRevenue || 0) * 12;
    const payback = annualRevenue > 0 ? totalCost / annualRevenue : 0;
    const landValue = Number(landArea || 0) * Number(officialPrice || 0);

    return { totalCost, annualRevenue, payback, landValue };
  }, [plantCapacity, monthlyRevenue, unitCost, landArea, officialPrice]);

  useEffect(() => {
    if (!mapRef.current) return;

    const markerSource = new VectorSource();

    const markerLayer = new VectorLayer({
      source: markerSource,
      style: new Style({
        image: new Circle({
          radius: 8,
          fill: new Fill({ color: "#ef4444" }),
          stroke: new Stroke({ color: "#ffffff", width: 2 }),
        }),
      }),
    });

    const satelliteLayer = new TileLayer({
      source: new XYZ({
        url: "https://xdworld.vworld.kr/2d/Satellite/service/{z}/{x}/{y}.jpeg",
      }),
    });

    const hybridLayer = new TileLayer({
      source: new XYZ({
        url: "https://xdworld.vworld.kr/2d/Hybrid/service/{z}/{x}/{y}.png",
      }),
    });

    const map = new Map({
      target: mapRef.current,
      layers: [satelliteLayer, hybridLayer, markerLayer],
      view: new View({
        center: fromLonLat([127.7669, 35.9078]),
        zoom: 7,
      }),
    });

    map.on("click", (event) => {
      const [lon, lat] = toLonLat(event.coordinate);

      setCoords({ lon, lat });
      setSelectedAddress("지도에서 선택한 위치");

      markerSource.clear();
      markerSource.addFeature(
        new Feature({
          geometry: new Point(event.coordinate),
        })
      );
    });

    mapObj.current = map;
    markerSourceRef.current = markerSource;

    return () => {
      map.setTarget(null);
    };
  }, []);

  const searchAddress = async () => {
    if (!address.trim()) {
      alert("주소 또는 지번을 입력하세요.");
      return;
    }

    const apiKey = import.meta.env.VITE_VWORLD_API_KEY;
    const searchTypes = ["ROAD", "PARCEL"];

    try {
      let foundPoint = null;

      for (const type of searchTypes) {
        const params = new URLSearchParams({
          service: "address",
          request: "getcoord",
          version: "2.0",
          crs: "EPSG:4326",
          address,
          refine: "true",
          simple: "false",
          format: "json",
          type,
          key: apiKey,
        });

        const response = await fetch(`/vworld/req/address?${params.toString()}`);
        const data = await response.json();

        if (data?.response?.status === "OK") {
          foundPoint = data.response.result.point;
          break;
        }
      }

      if (!foundPoint) {
        alert("주소를 찾을 수 없습니다.");
        return;
      }

      const lon = Number(foundPoint.x);
      const lat = Number(foundPoint.y);
      const coord = fromLonLat([lon, lat]);

      setCoords({ lon, lat });
      setSelectedAddress(address);

      mapObj.current.getView().animate({
        center: coord,
        zoom: 18,
        duration: 800,
      });

      markerSourceRef.current.clear();
      markerSourceRef.current.addFeature(
        new Feature({
          geometry: new Point(coord),
        })
      );
    } catch (error) {
      console.error(error);
      alert("검색 오류가 발생했습니다.");
    }
  };

  const openUrl = (url) => {
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const openVworld3D = () => {
    openUrl("https://map.vworld.kr/map/maps.do");
  };

  const printPage = () => {
  if (mapObj.current) {
    const view = mapObj.current.getView();

    mapObj.current.updateSize();

    setTimeout(() => {
      view.setCenter(view.getCenter());
      mapObj.current.renderSync();

      setTimeout(() => {
        window.print();
      }, 500);
    }, 300);
  } else {
    window.print();
  }
};

  const formatWon = (value) => `${Math.round(value || 0).toLocaleString()}원`;

  return (
    <div className="app">
      <header className="topbar">
        <div className="title">태양광 부지 검토 MVP</div>

        <input
          className="top-search"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && searchAddress()}
          placeholder="주소 또는 지번 입력"
        />

        <button className="primary-btn" onClick={searchAddress}>
          검색
        </button>

        <button className="three-d-btn" onClick={openVworld3D}>
          브이월드 3D
        </button>

        <button className="print-btn" onClick={printPage}>
          프린트
        </button>
      </header>

      <main className="layout">
        <section className="left-panel">
          <div className="panel">
            <h2>사업성 체크</h2>

            <div className="field">
              <label className="label">발전소 설치용량(kW)</label>
              <input
                className="input"
                type="number"
                value={plantCapacity}
                onChange={(e) => setPlantCapacity(e.target.value)}
              />
            </div>

            <div className="info-row">
              <span>적용 설치단가</span>
              <b>{formatWon(unitCost)}/kW</b>
            </div>

            <div className="field">
              <label className="label">월 예상수익(원)</label>
              <input
                className="input"
                type="number"
                value={monthlyRevenue}
                onChange={(e) => setMonthlyRevenue(e.target.value)}
              />
            </div>

            <div className="result-box">
              <div className="info-row">
                <span>총 시공비</span>
                <b>{formatWon(biz.totalCost)}</b>
              </div>
              <div className="info-row">
                <span>연 수익</span>
                <b>{formatWon(biz.annualRevenue)}</b>
              </div>
              <div className="info-row">
                <span>월 수익</span>
                <b>{formatWon(monthlyRevenue)}</b>
              </div>
              <div className="info-row">
                <span>회수기간</span>
                <b>{biz.payback ? `${biz.payback.toFixed(1)}년` : "-"}</b>
              </div>
            </div>
          </div>

          <div className="panel no-print">
            <h2>설치단가 기준</h2>
            <table className="price-table">
              <tbody>
                <tr>
                  <td>10 ~ 45kW</td>
                  <td>1,427,167원/kW</td>
                </tr>
                <tr>
                  <td>46 ~ 65kW</td>
                  <td>1,294,000원/kW</td>
                </tr>
                <tr>
                  <td>66 ~ 90kW</td>
                  <td>1,162,667원/kW</td>
                </tr>
                <tr>
                  <td>91kW 초과</td>
                  <td>1,092,000원/kW</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="panel no-print">
            <h2>빠른 링크</h2>

            <button
              className="link-btn"
              onClick={() => openUrl("https://www.eum.go.kr")}
            >
              토지이음
            </button>

            <button
              className="link-btn"
              onClick={() => openUrl("https://www.gov.kr")}
            >
              정부24
            </button>

            <button
              className="link-btn"
              onClick={() => openUrl("https://online.kepco.co.kr")}
            >
              한전ON
            </button>

            <button className="link-btn" onClick={openVworld3D}>
              브이월드 3D
            </button>
          </div>
        </section>

        <section className="map-wrap">
          <div ref={mapRef} className="map"></div>
        </section>

        <aside className="right-panel">
          <div className="panel">
            <h2>선택 위치</h2>

            <div className="info-row">
              <span>주소</span>
              <b>{selectedAddress || "-"}</b>
            </div>

            <div className="info-row">
              <span>경도</span>
              <b>{coords ? coords.lon.toFixed(6) : "-"}</b>
            </div>

            <div className="info-row">
              <span>위도</span>
              <b>{coords ? coords.lat.toFixed(6) : "-"}</b>
            </div>
          </div>

          <div className="panel">
            <h2>한전 정보</h2>

            <div className="field">
              <label className="label">선로 여유용량(MW)</label>
              <input
                className="input"
                value={lineCapacity}
                onChange={(e) => setLineCapacity(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="label">인근 변전소</label>
              <input
                className="input"
                value={substation}
                onChange={(e) => setSubstation(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="label">계통연계 가능성</label>
              <select
                className="input"
                value={gridStatus}
                onChange={(e) => setGridStatus(e.target.value)}
              >
                <option>가능</option>
                <option>주의</option>
                <option>불가</option>
                <option>확인필요</option>
              </select>
            </div>

            <div className="field">
              <label className="label">비고</label>
              <textarea
                className="textarea"
                value={kepcoMemo}
                onChange={(e) => setKepcoMemo(e.target.value)}
              />
            </div>
          </div>

          <div className="panel">
            <h2>토지 정보</h2>

            <div className="field">
              <label className="label">용도지역</label>
              <input
                className="input"
                value={landUse}
                onChange={(e) => setLandUse(e.target.value)}
                placeholder="예: 계획관리지역"
              />
            </div>

            <div className="field">
              <label className="label">지목</label>
              <input
                className="input"
                value={landCategory}
                onChange={(e) => setLandCategory(e.target.value)}
                placeholder="예: 임야, 전, 답"
              />
            </div>

            <div className="field">
              <label className="label">면적(㎡)</label>
              <input
                className="input"
                type="number"
                value={landArea}
                onChange={(e) => setLandArea(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="label">공시지가(원/㎡)</label>
              <input
                className="input"
                type="number"
                value={officialPrice}
                onChange={(e) => setOfficialPrice(e.target.value)}
              />
            </div>

            <div className="info-row">
              <span>예상 토지가치</span>
              <b>{formatWon(biz.landValue)}</b>
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}

export default App;