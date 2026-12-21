import { Injectable } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { environment } from '../../../environments/environment';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class SocketService {
  private socket: Socket;

  private companyId: number | string | null = null;

  constructor() {
    this.socket = io(environment.apiBaseUrl, {
      autoConnect: false, // Connect manually when authenticated
      transports: ['websocket', 'polling'] // Prefer websocket
    });

    this.socket.on('connect', () => {
      if (this.companyId) {
        this.socket.emit('join_company', this.companyId);
      }
    });
  }

  private getAuthToken(): string | null {
    return localStorage.getItem('userToken') || sessionStorage.getItem('userToken');
  }

  connect(companyId: number | string) {
    const token = this.getAuthToken();
    if (!token) {
      return;
    }

    this.companyId = companyId;
    // Pass JWT via Socket.IO handshake auth payload (never URL query parameters)
    this.socket.auth = { token };

    if (!this.socket.connected) {
      this.socket.connect();
    } else {
      // If already connected, join room directly
      this.socket.emit('join_company', companyId);
    }
  }

  disconnect() {
    this.companyId = null;
    if (this.socket.connected) {
      this.socket.disconnect();
    }
  }

  onAttendanceUpdated(): Observable<any> {
    return new Observable(observer => {
      this.socket.on('attendance_updated', (data) => {
        observer.next(data);
      });

      return () => {
        this.socket.off('attendance_updated');
      };
    });
  }

  onNotificationUpdated(): Observable<any> {
    return new Observable(observer => {
      this.socket.on('notification_updated', (data) => {
        observer.next(data);
      });

      return () => {
        this.socket.off('notification_updated');
      };
    });
  }
}
